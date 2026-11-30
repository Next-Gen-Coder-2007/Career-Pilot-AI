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
import { computeSkillGaps, getRoleBySlug } from '@/lib/career-data';
import type { SupportedRoleSlug } from '@/types/career';
import type {
  ApiResponse,
  AssessmentAnswerInput,
  AssessmentDifficultyTarget,
  AssessmentMode,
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
  if (!Array.isArray(obj.questions) || obj.questions.length < 5 || obj.questions.length > 14) {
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

export interface AssessmentGenerationConfig {
  mode?: AssessmentMode;
  difficultyTarget?: AssessmentDifficultyTarget;
}

function getTargetQuestionCount(mode: AssessmentMode): number {
  if (mode === 'quick_sprint') return 6;
  if (mode === 'deep_dive') return 12;
  return 10;
}

function toPublicQuestion(q: StoredQuestion): AssessmentQuestion {
  return {
    id: q.id,
    skillName: q.skillName,
    skillCategory: q.skillCategory,
    difficulty: q.difficulty,
    type: q.type,
    prompt: q.prompt,
    options: q.options,
    codeSnippet: q.codeSnippet,
    estimatedSeconds: q.estimatedSeconds,
    hint: q.hint,
  };
}

export async function generateAssessment(
  targetRoleSlug: string,
  focusSkills?: string[],
  config?: AssessmentGenerationConfig
): Promise<ApiResponse<EvaluateAssessmentResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  const mode: AssessmentMode = config?.mode ?? 'standard';
  const difficultyTarget: AssessmentDifficultyTarget = config?.difficultyTarget ?? 'adaptive';
  const targetCount = getTargetQuestionCount(mode);

  try {
    const [profileSnap, skillsSnap] = await Promise.all([
      getDoc(doc(db, 'users', user.uid)),
      getDocs(collection(db, 'users', user.uid, 'skills')),
    ]);

    const profile = profileSnap.exists() ? (profileSnap.data() as ProfileRow) : null;
    const skills = skillsSnap.docs.map((d) => d.data() as UserSkillDoc);
    const roleDef = getRoleBySlug(targetRoleSlug as SupportedRoleSlug);
    const skillGaps = computeSkillGaps(
      roleDef,
      skills.map((s) => ({ ...s, skillId: s.id }))
    );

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
              codeSnippet: Schema.string(),
              estimatedSeconds: Schema.number(),
              hint: Schema.string(),
              correctAnswer: Schema.string(),
              evaluationCriteria: Schema.string(),
              explanation: Schema.string(),
            },
            optionalProperties: ['options', 'codeSnippet', 'estimatedSeconds', 'hint', 'correctAnswer'],
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GeneratedQuestionsPayload>({
      systemInstruction: `You are a Principal Staff Engineer and Technical Interviewer designing an industry-grade diagnostic skill assessment for the exact target role: "${roleDef.title}".
Generate exactly ${targetCount} high-signal, non-trivial technical questions strictly aligned with the role's requiredCompetencies and prioritizedSkillGaps.

Question quality rules:
1. If the candidate specifies targetTechStack or programmingLanguages or customTargetRole, anchor your questions, code snippets, and skillName values strictly to THEIR chosen tech stack and role—never default to unrelated frameworks (e.g., React/Node) unless they selected them.
2. Otherwise, align question "skillName" with the role's requiredCompetencies (or focusSkills if provided), prioritizing "critical" and "moderate" skill gaps and "self_reported" skills that need verification.
2. Avoid generic textbook trivia. Test real-world engineering judgment for ${roleDef.title}: debugging, time/space complexity, concurrency/async pitfalls, database indexing/queries, API/security edge cases, and system architecture trade-offs.
3. Include a balanced mix of "multiple_choice", "conceptual", "short_answer", and "scenario" questions.
4. For at least 3 questions, include a realistic, self-contained "codeSnippet" (plain code without markdown fences) asking the candidate to spot a bug, predict output, optimize complexity, or fix a race condition/query.
5. Every "multiple_choice" question MUST have exactly 4 distinct, technically plausible "options" (no "All of the above" or filler) and an exact matching "correctAnswer".
6. Set "estimatedSeconds" realistically per question (60-90 for multiple_choice, 120-180 for scenario/short_answer) and a concise 1-sentence "hint" that nudges thinking without giving away the answer.
7. Respect difficultyTarget ("${difficultyTarget}"): if "adaptive", calibrate across beginner, intermediate, and advanced based on existingSkills and experienceLevel; otherwise weight heavily toward "${difficultyTarget}".`,
      prompt: JSON.stringify({
        targetRoleSlug,
        roleTitle: profile?.custom_target_role || roleDef.title,
        roleSummary: roleDef.summary,
        mode,
        targetCount,
        difficultyTarget,
        experienceLevel: profile?.experience_level ?? 'student',
        programmingLanguages: profile?.programming_languages ?? [],
        targetTechStack: profile?.target_tech_stack ?? [],
        requiredCompetencies: roleDef.competencies.map((c) => ({
          skillName: c.skillName,
          category: c.category,
          requiredLevel: c.requiredLevel,
          weight: c.weight,
        })),
        prioritizedSkillGaps: skillGaps.map((g) => ({
          skillName: g.skillName,
          currentLevel: g.currentLevel,
          requiredLevel: g.requiredLevel,
          source: g.source,
          gapSeverity: g.gapSeverity,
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
      mode,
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
        mode,
        questions: aiRes.data.questions.map(toPublicQuestion),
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

export interface AssessmentProgressMeta {
  currentIndex?: number;
  elapsedSeconds?: number;
  flaggedIds?: string[];
}

export async function saveAssessmentProgress(
  assessmentId: string,
  userId: string,
  answers: AssessmentAnswerInput[],
  meta?: AssessmentProgressMeta
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    await updateDoc(doc(db, 'users', userId, 'assessments', assessmentId), {
      answers,
      ...(meta?.currentIndex !== undefined ? { currentIndex: meta.currentIndex } : {}),
      ...(meta?.elapsedSeconds !== undefined ? { elapsedSeconds: meta.elapsedSeconds } : {}),
      ...(meta?.flaggedIds !== undefined ? { flaggedIds: meta.flaggedIds } : {}),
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
    const aiEvalMap = new Map<string, QuestionEvaluation>();
    for (const qe of g.questionEvaluations) {
      aiEvalMap.set(qe.questionId, qe);
    }

    const normalizedEvals: QuestionEvaluation[] = assessment.questions.map((q) => {
      const studentAnswer = (answerMap.get(q.id) ?? '').trim();
      const aiQe = aiEvalMap.get(q.id);
      const refAnswer = q.correctAnswer ?? q.evaluationCriteria ?? '';
      const refExplanation = aiQe?.explanation || q.explanation || '';

      if (!studentAnswer) {
        return {
          questionId: q.id,
          skillName: q.skillName,
          status: 'unanswered',
          score: 0,
          proficiencyLevel: 'Beginner',
          submittedAnswer: '',
          correctAnswer: refAnswer || undefined,
          aiFeedback: 'No answer was submitted for this question.',
          explanation: refExplanation,
        };
      }

      if (q.type === 'multiple_choice' && q.correctAnswer) {
        const isCorrect =
          studentAnswer.toLowerCase() === q.correctAnswer.trim().toLowerCase();
        return {
          questionId: q.id,
          skillName: q.skillName,
          status: isCorrect ? 'correct' : 'incorrect',
          score: isCorrect ? 100 : 0,
          proficiencyLevel: isCorrect ? 'Advanced' : 'Beginner',
          submittedAnswer: studentAnswer,
          correctAnswer: q.correctAnswer,
          aiFeedback:
            aiQe?.aiFeedback ||
            (isCorrect
              ? 'Exact match with the expected technical solution.'
              : `Selected "${studentAnswer}", whereas "${q.correctAnswer}" is the accurate choice.`),
          explanation: refExplanation,
        };
      }

      const clampedScore = Math.max(0, Math.min(100, Math.round(aiQe?.score ?? 0)));
      const derivedStatus: QuestionEvaluation['status'] =
        clampedScore >= 80 ? 'correct' : clampedScore >= 40 ? 'partial' : 'incorrect';
      const derivedTier: ProficiencyTier =
        clampedScore >= 85
          ? 'Advanced'
          : clampedScore >= 65
            ? 'Intermediate'
            : clampedScore >= 40
              ? 'Developing'
              : 'Beginner';

      return {
        questionId: q.id,
        skillName: q.skillName,
        status: aiQe?.status ?? derivedStatus,
        score: clampedScore,
        proficiencyLevel: aiQe?.proficiencyLevel ?? derivedTier,
        submittedAnswer: studentAnswer,
        correctAnswer: refAnswer || undefined,
        aiFeedback: aiQe?.aiFeedback ?? 'Evaluated against role rubric.',
        explanation: refExplanation,
      };
    });

    const roundedScore =
      normalizedEvals.length > 0
        ? Math.round(
            normalizedEvals.reduce((sum, item) => sum + item.score, 0) / normalizedEvals.length
          )
        : 0;
    const derivedProficiency: ProficiencyTier =
      roundedScore >= 85
        ? 'Advanced'
        : roundedScore >= 65
          ? 'Intermediate'
          : roundedScore >= 40
            ? 'Developing'
            : 'Beginner';
    const now = new Date().toISOString();

    await updateDoc(assessmentRef, {
      status: 'completed',
      answers,
      overallScore: roundedScore,
      proficiencyLevel: derivedProficiency,
      strengths: g.strengths,
      weaknesses: g.weaknesses,
      improvementTopics: g.improvementTopics,
      questionEvaluations: normalizedEvals,
      feedbackSummary: g.feedbackSummary,
      completedAt: now,
    });

    const batch = writeBatch(db);
    for (const qe of normalizedEvals) {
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
        questions: assessment.questions.map(toPublicQuestion),
        answers,
        overallScore: roundedScore,
        readinessScore: roundedScore,
        proficiencyLevel: derivedProficiency,
        strengths: g.strengths,
        weaknesses: g.weaknesses,
        improvementTopics: g.improvementTopics,
        feedbackSummary: g.feedbackSummary,
        questionEvaluations: normalizedEvals,
        completedAt: now,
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

export interface AssessmentHistoryItem {
  assessmentId: string;
  roleSlug?: string;
  mode?: AssessmentMode;
  overallScore: number;
  proficiencyLevel?: ProficiencyTier;
  completedAt: string | null;
  questionCount: number;
  fullRecord: EvaluateAssessmentResponse;
}

export async function fetchUserAssessments(userId: string): Promise<
  ApiResponse<{
    inProgress: {
      assessmentId: string;
      mode?: AssessmentMode;
      questions: AssessmentQuestion[];
      answers: AssessmentAnswerInput[];
      currentIndex?: number;
      elapsedSeconds?: number;
      flaggedIds?: string[];
    } | null;
    latestCompleted: EvaluateAssessmentResponse | null;
    history: AssessmentHistoryItem[];
  }>
> {
  if (!isFirebaseConfigured) {
    return {
      success: true,
      data: { inProgress: null, latestCompleted: null, history: [] },
      error: null,
    };
  }

  try {
    const q = query(
      collection(db, 'users', userId, 'assessments'),
      orderBy('createdAt', 'desc'),
      limit(8)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map(
      (d) =>
        ({
          ...(d.data() as AssessmentDoc & {
            mode?: AssessmentMode;
            currentIndex?: number;
            elapsedSeconds?: number;
            flaggedIds?: string[];
          }),
          id: d.id,
        })
    );

    const toCompletedRecord = (
      r: AssessmentDoc & { mode?: AssessmentMode }
    ): EvaluateAssessmentResponse => {
      const qMap = new Map(r.questions.map((item) => [item.id, item]));
      const aMap = new Map(
        (r.answers ?? []).map((ans) => [ans.questionId, ans.selectedOption ?? ans.shortAnswer ?? ''])
      );
      const enrichedEvals = (r.questionEvaluations ?? []).map((qe) => {
        const q = qMap.get(qe.questionId);
        return {
          ...qe,
          submittedAnswer: qe.submittedAnswer ?? aMap.get(qe.questionId) ?? '',
          correctAnswer: qe.correctAnswer ?? q?.correctAnswer ?? q?.evaluationCriteria ?? undefined,
        };
      });
      return {
        assessmentId: r.id,
        status: 'completed',
        mode: r.mode,
        questions: r.questions.map(toPublicQuestion),
        answers: r.answers ?? [],
        overallScore: r.overallScore ?? 0,
        readinessScore: r.overallScore ?? 0,
        proficiencyLevel: r.proficiencyLevel,
        strengths: r.strengths,
        weaknesses: r.weaknesses,
        improvementTopics: r.improvementTopics,
        feedbackSummary: r.feedbackSummary ?? undefined,
        questionEvaluations: enrichedEvals,
        completedAt: r.completedAt ?? undefined,
      };
    };

    const inProgressRow = rows.find((r) => r.status === 'in_progress') ?? null;
    const completedRows = rows.filter((r) => r.status === 'completed');
    const completedRow = completedRows[0] ?? null;

    return {
      success: true,
      data: {
        inProgress: inProgressRow
          ? {
              assessmentId: inProgressRow.id,
              mode: inProgressRow.mode,
              questions: inProgressRow.questions.map(toPublicQuestion),
              answers: inProgressRow.answers ?? [],
              currentIndex: inProgressRow.currentIndex ?? 0,
              elapsedSeconds: inProgressRow.elapsedSeconds ?? 0,
              flaggedIds: inProgressRow.flaggedIds ?? [],
            }
          : null,
        latestCompleted: completedRow ? toCompletedRecord(completedRow) : null,
        history: completedRows.map((r) => ({
          assessmentId: r.id,
          roleSlug: r.roleSlug,
          mode: r.mode,
          overallScore: r.overallScore ?? 0,
          proficiencyLevel: r.proficiencyLevel,
          completedAt: r.completedAt ?? null,
          questionCount: r.questions?.length ?? 0,
          fullRecord: toCompletedRecord(r),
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
        message: err instanceof Error ? err.message : 'Failed to load assessments.',
      },
    };
  }
}
