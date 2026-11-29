import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
import type {
  ApiResponse,
  AssessmentAnswerInput,
  AssessmentQuestion,
  EvaluateAssessmentResponse,
  ProficiencyTier,
  QuestionEvaluation,
} from '@/types/api';
import type { AssessmentDoc, ProfileRow, UserSkillDoc } from '@/types/database';

type StoredQuestion = AssessmentQuestion & {
  correctAnswer?: string;
  evaluationCriteria?: string;
  explanation?: string;
};

interface GeneratedQuestionsPayload {
  questions: StoredQuestion[];
}

interface GradePayload {
  overallScore: number;
  proficiencyLevel: ProficiencyTier;
  strengths: string[];
  weaknesses: string[];
  improvementTopics: string[];
  feedbackSummary: string;
  questionEvaluations: QuestionEvaluation[];
}

function validateGeneratedQuestions(raw: unknown): GeneratedQuestionsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { questions?: unknown };
  if (!Array.isArray(obj.questions) || obj.questions.length < 6 || obj.questions.length > 12) {
    return null;
  }
  return obj as GeneratedQuestionsPayload;
}

function validateGradePayload(raw: unknown): GradePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.overallScore !== 'number' ||
    typeof obj.proficiencyLevel !== 'string' ||
    !Array.isArray(obj.strengths) ||
    !Array.isArray(obj.weaknesses) ||
    !Array.isArray(obj.improvementTopics) ||
    typeof obj.feedbackSummary !== 'string' ||
    !Array.isArray(obj.questionEvaluations)
  ) {
    return null;
  }
  return obj as unknown as GradePayload;
}

function mapProficiencyToSkillLevel(
  proficiency: ProficiencyTier
): 'beginner' | 'intermediate' | 'advanced' {
  if (proficiency === 'Advanced') return 'advanced';
  if (proficiency === 'Intermediate') return 'intermediate';
  return 'beginner';
}

export async function generateAssessment(
  targetRoleSlug: string,
  focusSkills?: string[]
): Promise<ApiResponse<EvaluateAssessmentResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const [profileSnap, skillsSnap] = await Promise.all([
      getDoc(doc(db, 'users', user.uid)),
      getDocs(collection(db, 'users', user.uid, 'skills')),
    ]);

    const profile = profileSnap.exists() ? (profileSnap.data() as ProfileRow) : null;
    const skills = skillsSnap.docs.map((d) => d.data() as UserSkillDoc);

    const responseSchema = Schema.object({
      properties: {
        questions: Schema.array({
          items: Schema.object({
            properties: {
              id: Schema.string(),
              skillName: Schema.string(),
              skillCategory: Schema.string(),
              difficulty: Schema.enumString({ enum: ['beginner', 'intermediate', 'advanced'] }),
              type: Schema.enumString({
                enum: ['multiple_choice', 'conceptual', 'short_answer', 'scenario'],
              }),
              prompt: Schema.string(),
              options: Schema.array({ items: Schema.string() }),
              correctAnswer: Schema.string(),
              evaluationCriteria: Schema.string(),
              explanation: Schema.string(),
            },
            optionalProperties: ['options', 'correctAnswer'],
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GeneratedQuestionsPayload>({
      systemInstruction:
        'You are a Principal Technical Interviewer designing a personalized diagnostic skill assessment. Generate 8 to 10 high-signal technical questions tailored to the candidate target role across programming fundamentals, DSA, databases, backend/frontend, system design, and role-specific technologies. Include multiple_choice, conceptual, short_answer, and scenario types.',
      prompt: JSON.stringify({
        targetRoleSlug,
        experienceLevel: profile?.experience_level ?? 'student',
        programmingLanguages: profile?.programming_languages ?? [],
        existingSkills: skills.map((s) => ({
          skillName: s.skillName,
          level: s.level,
          source: s.source,
        })),
        focusSkills: focusSkills ?? [],
      }),
      responseSchema,
      validator: validateGeneratedQuestions,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Failed to generate assessment.',
        },
      };
    }

    const now = new Date().toISOString();
    const docRef = await addDoc(collection(db, 'users', user.uid, 'assessments'), {
      roleSlug: targetRoleSlug,
      status: 'in_progress',
      questions: aiRes.data.questions,
      answers: [],
      overallScore: null,
      feedbackSummary: null,
      createdAt: now,
      completedAt: null,
    });

    await updateDoc(docRef, { id: docRef.id });

    return {
      success: true,
      data: {
        assessmentId: docRef.id,
        status: 'in_progress',
        questions: aiRes.data.questions.map((q) => ({
          id: q.id,
          skillName: q.skillName,
          skillCategory: q.skillCategory,
          difficulty: q.difficulty,
          type: q.type,
          prompt: q.prompt,
          options: q.options,
        })),
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to generate assessment.',
      },
    };
  }
}

export async function saveAssessmentProgress(
  assessmentId: string,
  userId: string,
  answers: AssessmentAnswerInput[]
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    await updateDoc(doc(db, 'users', userId, 'assessments', assessmentId), {
      answers,
    });
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to save progress.',
      },
    };
  }
}

export async function gradeAssessment(
  assessmentId: string,
  answers: AssessmentAnswerInput[]
): Promise<ApiResponse<EvaluateAssessmentResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const assessmentRef = doc(db, 'users', user.uid, 'assessments', assessmentId);
    const snap = await getDoc(assessmentRef);
    if (!snap.exists()) {
      return {
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Assessment not found.' },
      };
    }

    const assessment = snap.data() as AssessmentDoc;
    if (assessment.status === 'completed') {
      return {
        success: false,
        data: null,
        error: { code: 'VALIDATION_ERROR', message: 'Assessment has already been graded.' },
      };
    }

    const answerMap = new Map<string, string>();
    for (const a of answers) {
      answerMap.set(a.questionId, (a.selectedOption ?? a.shortAnswer ?? '').trim());
    }

    const evalInput = assessment.questions.map((q) => ({
      id: q.id,
      skillName: q.skillName,
      skillCategory: q.skillCategory,
      difficulty: q.difficulty,
      type: q.type,
      prompt: q.prompt,
      correctAnswer: q.correctAnswer ?? null,
      evaluationCriteria: q.evaluationCriteria ?? '',
      explanation: q.explanation ?? '',
      studentAnswer: answerMap.get(q.id) || '[UNANSWERED]',
    }));

    const gradeSchema = Schema.object({
      properties: {
        overallScore: Schema.number(),
        proficiencyLevel: Schema.enumString({
          enum: ['Beginner', 'Developing', 'Intermediate', 'Advanced'],
        }),
        strengths: Schema.array({ items: Schema.string() }),
        weaknesses: Schema.array({ items: Schema.string() }),
        improvementTopics: Schema.array({ items: Schema.string() }),
        feedbackSummary: Schema.string(),
        questionEvaluations: Schema.array({
          items: Schema.object({
            properties: {
              questionId: Schema.string(),
              skillName: Schema.string(),
              status: Schema.enumString({
                enum: ['correct', 'partial', 'incorrect', 'unanswered'],
              }),
              score: Schema.number(),
              proficiencyLevel: Schema.enumString({
                enum: ['Beginner', 'Developing', 'Intermediate', 'Advanced'],
              }),
              aiFeedback: Schema.string(),
              explanation: Schema.string(),
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GradePayload>({
      systemInstruction:
        'You are a Principal Technical Interviewer grading a student assessment. If studentAnswer is empty or "[UNANSWERED]", you MUST mark status as "unanswered" and score as 0. Never inflate scores.',
      prompt: JSON.stringify(evalInput),
      responseSchema: gradeSchema,
      validator: validateGradePayload,
      temperature: 0.1,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Failed to grade assessment.',
        },
      };
    }

    const g = aiRes.data;
    const roundedScore = Math.max(0, Math.min(100, Math.round(g.overallScore)));
    const now = new Date().toISOString();

    await updateDoc(assessmentRef, {
      status: 'completed',
      answers,
      overallScore: roundedScore,
      proficiencyLevel: g.proficiencyLevel,
      strengths: g.strengths,
      weaknesses: g.weaknesses,
      improvementTopics: g.improvementTopics,
      questionEvaluations: g.questionEvaluations,
      feedbackSummary: g.feedbackSummary,
      completedAt: now,
    });

    const batch = writeBatch(db);
    for (const qe of g.questionEvaluations) {
      if (qe.status === 'unanswered') continue;
      const sid = qe.skillName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const skillRef = doc(db, 'users', user.uid, 'skills', sid);
      const skillDoc: UserSkillDoc = {
        id: sid,
        skillName: qe.skillName,
        category: 'Assessed',
        level: mapProficiencyToSkillLevel(qe.proficiencyLevel),
        source: 'demonstrated',
        confidenceScore: Math.round(qe.score),
        lastVerifiedAt: now,
        updatedAt: now,
      };
      batch.set(skillRef, skillDoc, { merge: true });
    }
    batch.update(doc(db, 'users', user.uid), {
      readiness_score: roundedScore,
      updated_at: now,
    });
    await batch.commit();

    return {
      success: true,
      data: {
        assessmentId,
        status: 'completed',
        overallScore: roundedScore,
        readinessScore: roundedScore,
        proficiencyLevel: g.proficiencyLevel,
        strengths: g.strengths,
        weaknesses: g.weaknesses,
        improvementTopics: g.improvementTopics,
        feedbackSummary: g.feedbackSummary,
        questionEvaluations: g.questionEvaluations,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to grade assessment.',
      },
    };
  }
}

export async function fetchUserAssessments(userId: string): Promise<
  ApiResponse<{
    inProgress: {
      assessmentId: string;
      questions: AssessmentQuestion[];
      answers: AssessmentAnswerInput[];
    } | null;
    latestCompleted: EvaluateAssessmentResponse | null;
  }>
> {
  if (!isFirebaseConfigured) {
    return { success: true, data: { inProgress: null, latestCompleted: null }, error: null };
  }

  try {
    const q = query(
      collection(db, 'users', userId, 'assessments'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ ...(d.data() as AssessmentDoc), id: d.id }));

    const inProgressRow = rows.find((r) => r.status === 'in_progress') ?? null;
    const completedRow = rows.find((r) => r.status === 'completed') ?? null;

    return {
      success: true,
      data: {
        inProgress: inProgressRow
          ? {
              assessmentId: inProgressRow.id,
              questions: inProgressRow.questions.map((item) => ({
                id: item.id,
                skillName: item.skillName,
                skillCategory: item.skillCategory,
                difficulty: item.difficulty,
                type: item.type,
                prompt: item.prompt,
                options: item.options,
              })),
              answers: inProgressRow.answers ?? [],
            }
          : null,
        latestCompleted: completedRow
          ? {
              assessmentId: completedRow.id,
              status: 'completed',
              overallScore: completedRow.overallScore ?? 0,
              readinessScore: completedRow.overallScore ?? 0,
              proficiencyLevel: completedRow.proficiencyLevel,
              strengths: completedRow.strengths,
              weaknesses: completedRow.weaknesses,
              improvementTopics: completedRow.improvementTopics,
              feedbackSummary: completedRow.feedbackSummary ?? undefined,
              questionEvaluations: completedRow.questionEvaluations ?? [],
            }
          : null,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load assessments.',
      },
    };
  }
}
