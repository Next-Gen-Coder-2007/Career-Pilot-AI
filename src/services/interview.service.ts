import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
import type {
  ApiResponse,
  InterviewEvaluationDTO,
  InterviewPrepResponse,
  InterviewQuestionDTO,
} from '@/types/api';
import type { InterviewFocusArea, UserSkillDoc } from '@/types/database';

function validateQuestions(raw: unknown): { questions: InterviewQuestionDTO[] } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { questions?: unknown };
  if (!Array.isArray(obj.questions) || obj.questions.length < 3) return null;
  return obj as { questions: InterviewQuestionDTO[] };
}

function validateEvaluation(raw: unknown): InterviewEvaluationDTO | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.score !== 'number' ||
    !Array.isArray(obj.strengths) ||
    !Array.isArray(obj.improvements) ||
    typeof obj.modelAnswerOutline !== 'string'
  ) {
    return null;
  }
  return {
    score: Math.max(0, Math.min(100, Math.round(obj.score))),
    strengths: obj.strengths.map(String),
    improvements: obj.improvements.map(String),
    modelAnswerOutline: obj.modelAnswerOutline,
  };
}

export async function generateInterviewQuestions(
  targetRoleSlug: string,
  focusArea: InterviewFocusArea
): Promise<ApiResponse<InterviewPrepResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const skillsSnap = await getDocs(collection(db, 'users', user.uid, 'skills'));
    const skills = skillsSnap.docs.map((d) => d.data() as UserSkillDoc);

    const responseSchema = Schema.object({
      properties: {
        questions: Schema.array({
          items: Schema.object({
            properties: {
              id: Schema.string(),
              topic: Schema.string(),
              difficulty: Schema.enumString({ enum: ['junior', 'mid'] }),
              question: Schema.string(),
              keyPointsExpected: Schema.array({ items: Schema.string() }),
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<{ questions: InterviewQuestionDTO[] }>({
      systemInstruction: `You are a Senior Technical Interviewer. Generate 4 realistic, role-specific ${focusArea} interview questions tailored to the candidate's target role and skill profile.`,
      prompt: JSON.stringify({ targetRoleSlug, focusArea, skills }),
      responseSchema,
      validator: validateQuestions,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Failed to generate interview questions.',
        },
      };
    }

    const sessionRef = await addDoc(
      collection(db, 'users', user.uid, 'interviewSessions'),
      {
        roleSlug: targetRoleSlug,
        focusArea,
        questions: aiRes.data.questions,
        evaluations: [],
        createdAt: new Date().toISOString(),
      }
    );
    await updateDoc(sessionRef, { id: sessionRef.id });

    return {
      success: true,
      data: {
        sessionId: sessionRef.id,
        questions: aiRes.data.questions,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to generate interview session.',
      },
    };
  }
}

export async function evaluateInterviewAnswer(
  sessionId: string,
  questionId: string,
  userAnswer: string
): Promise<ApiResponse<InterviewPrepResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const sessionRef = doc(db, 'users', user.uid, 'interviewSessions', sessionId);
    const snap = await getDoc(sessionRef);
    if (!snap.exists()) {
      return {
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Interview session not found.' },
      };
    }

    const sessionData = snap.data() as {
      questions?: InterviewQuestionDTO[];
      evaluations?: Array<InterviewEvaluationDTO & { questionId: string }>;
    };
    const targetQuestion = (sessionData.questions ?? []).find((q) => q.id === questionId);
    if (!targetQuestion) {
      return {
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'Question not found.' },
      };
    }

    const evalSchema = Schema.object({
      properties: {
        score: Schema.number(),
        strengths: Schema.array({ items: Schema.string() }),
        improvements: Schema.array({ items: Schema.string() }),
        modelAnswerOutline: Schema.string(),
      },
    });

    const aiRes = await generateStructuredAI<InterviewEvaluationDTO>({
      systemInstruction:
        'You are a Senior Technical Interviewer evaluating a candidate response against expected key points. Be accurate, constructive, and never inflate scores.',
      prompt: JSON.stringify({
        question: targetQuestion.question,
        keyPointsExpected: targetQuestion.keyPointsExpected,
        candidateAnswer: userAnswer,
      }),
      responseSchema: evalSchema,
      validator: validateEvaluation,
      temperature: 0.2,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Evaluation failed.',
        },
      };
    }

    const existingEvals = sessionData.evaluations ?? [];
    const nextEvals = [
      ...existingEvals.filter((e) => e.questionId !== questionId),
      { questionId, ...aiRes.data },
    ];
    await updateDoc(sessionRef, { evaluations: nextEvals });

    return {
      success: true,
      data: {
        sessionId,
        evaluation: aiRes.data,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Answer evaluation failed.',
      },
    };
  }
}
