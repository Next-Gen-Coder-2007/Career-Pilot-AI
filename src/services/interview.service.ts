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
} from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
import { getRoleBySlug } from '@/lib/career-data';
import type { SupportedRoleSlug } from '@/types/career';
import type {
  ApiResponse,
  InterviewEvaluationDTO,
  InterviewPrepResponse,
  InterviewQuestionDTO,
} from '@/types/api';
import type { InterviewFocusArea, ProfileRow, UserSkillDoc } from '@/types/database';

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

export type InterviewResponseMode = 'voice_or_text' | 'code' | 'written';

export interface InterviewTurnMessage {
  role: 'interviewer' | 'candidate';
  content: string;
  timestamp: string;
  responseMode?: InterviewResponseMode;
  codeStarter?: string;
  codeSubmission?: string;
}

export interface InterviewQuestionBreakdown {
  question: string;
  candidateResponse: string;
  codeSubmission?: string;
  idealAnswer: string;
  feedback: string;
  score: number;
  status: 'strong' | 'partial' | 'weak' | 'skipped';
}

export interface FinalInterviewReport {
  overallScore: number;
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'Needs Practice';
  technicalDepth: number;
  problemSolving: number;
  communicationClarity: number;
  architectureAndTradeoffs: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  nextSteps: string[];
  questionBreakdowns?: InterviewQuestionBreakdown[];
}

function validateTurnReply(raw: unknown): {
  reply: string;
  shouldWrapUp: boolean;
  responseMode?: InterviewResponseMode;
  codeStarter?: string;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    reply?: unknown;
    shouldWrapUp?: unknown;
    responseMode?: unknown;
    codeStarter?: unknown;
  };
  if (typeof obj.reply !== 'string' || !obj.reply.trim()) return null;
  const mode: InterviewResponseMode =
    obj.responseMode === 'code' || obj.responseMode === 'written'
      ? obj.responseMode
      : 'voice_or_text';
  return {
    reply: obj.reply.trim(),
    shouldWrapUp: Boolean(obj.shouldWrapUp),
    responseMode: mode,
    codeStarter: typeof obj.codeStarter === 'string' ? obj.codeStarter : undefined,
  };
}

function validateFinalReport(raw: unknown): FinalInterviewReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.overallScore !== 'number' ||
    typeof obj.verdict !== 'string' ||
    typeof obj.summary !== 'string' ||
    !Array.isArray(obj.strengths) ||
    !Array.isArray(obj.improvements)
  ) {
    return null;
  }
  const clamp = (v: unknown) =>
    Math.max(0, Math.min(100, Math.round(typeof v === 'number' ? v : 0)));
  const validVerdict = ['Strong Hire', 'Hire', 'Lean Hire', 'Needs Practice'].includes(
    obj.verdict
  )
    ? (obj.verdict as FinalInterviewReport['verdict'])
    : 'Needs Practice';

  const rawBreakdowns = Array.isArray(obj.questionBreakdowns) ? obj.questionBreakdowns : [];
  const questionBreakdowns: InterviewQuestionBreakdown[] = rawBreakdowns
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
    .map((b) => {
      const s = clamp(b.score);
      const st =
        b.status === 'strong' || b.status === 'partial' || b.status === 'weak' || b.status === 'skipped'
          ? b.status
          : s >= 80
            ? 'strong'
            : s >= 45
              ? 'partial'
              : s > 0
                ? 'weak'
                : 'skipped';
      return {
        question: String(b.question ?? ''),
        candidateResponse: String(b.candidateResponse ?? ''),
        ...(typeof b.codeSubmission === 'string' && b.codeSubmission.trim()
          ? { codeSubmission: b.codeSubmission }
          : {}),
        idealAnswer: String(b.idealAnswer ?? ''),
        feedback: String(b.feedback ?? ''),
        score: s,
        status: st,
      };
    });

  return {
    overallScore: clamp(obj.overallScore),
    verdict: validVerdict,
    technicalDepth: clamp(obj.technicalDepth),
    problemSolving: clamp(obj.problemSolving),
    communicationClarity: clamp(obj.communicationClarity),
    architectureAndTradeoffs: clamp(obj.architectureAndTradeoffs),
    summary: obj.summary,
    strengths: obj.strengths.map(String),
    improvements: obj.improvements.map(String),
    nextSteps: Array.isArray(obj.nextSteps) ? obj.nextSteps.map(String) : [],
    questionBreakdowns,
  };
}

export async function startLiveInterviewSession(
  targetRoleSlug: string,
  focusArea: InterviewFocusArea
): Promise<ApiResponse<{ sessionId: string; firstMessage: InterviewTurnMessage }>> {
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
    const roleDef = getRoleBySlug(targetRoleSlug as SupportedRoleSlug);
    const roleTitle = profile?.custom_target_role || roleDef.title;

    const schema = Schema.object({
      properties: {
        reply: Schema.string(),
        shouldWrapUp: Schema.boolean(),
        responseMode: Schema.enumString({ enum: ['voice_or_text', 'code', 'written'] }),
        codeStarter: Schema.string(),
      },
      optionalProperties: ['codeStarter'],
    });

    const aiRes = await generateStructuredAI<{
      reply: string;
      shouldWrapUp: boolean;
      responseMode?: InterviewResponseMode;
      codeStarter?: string;
    }>({
      systemInstruction: `You are a warm, sharp Staff Engineer conducting a live voice-and-chat ${focusArea.replace('_', ' ')} interview for a "${roleTitle}" candidate.
Greet the candidate briefly by first name if available, and ask ONE crisp, realistic opening question tailored to their targetTechStack and programmingLanguages. Keep your response concise (2-4 sentences) so it sounds natural when spoken aloud. Set responseMode to "voice_or_text" (or "code" with a short codeStarter if asking them to write/debug code).`,
      prompt: JSON.stringify({
        candidateName: profile?.full_name || 'there',
        roleTitle,
        focusArea,
        targetTechStack: profile?.target_tech_stack ?? [],
        programmingLanguages: profile?.programming_languages ?? [],
        skills: skills.slice(0, 8).map((s) => `${s.skillName} (${s.level})`),
      }),
      responseSchema: schema,
      validator: validateTurnReply,
      temperature: 0.35,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Could not start interview session.',
        },
      };
    }

    const now = new Date().toISOString();
    const firstMessage: InterviewTurnMessage = {
      role: 'interviewer',
      content: aiRes.data.reply,
      timestamp: now,
      responseMode: aiRes.data.responseMode ?? 'voice_or_text',
      ...(aiRes.data.codeStarter ? { codeStarter: aiRes.data.codeStarter } : {}),
    };

    const sessionRef = await addDoc(collection(db, 'users', user.uid, 'interviewSessions'), {
      mode: 'interactive_live',
      roleSlug: targetRoleSlug,
      focusArea,
      transcript: [firstMessage],
      report: null,
      createdAt: now,
    });
    await updateDoc(sessionRef, { id: sessionRef.id });

    return {
      success: true,
      data: { sessionId: sessionRef.id, firstMessage },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to start live interview.',
      },
    };
  }
}

export async function sendLiveInterviewTurn(
  sessionId: string,
  targetRoleSlug: string,
  focusArea: InterviewFocusArea,
  transcript: InterviewTurnMessage[],
  candidateText: string,
  currentTurn: number,
  maxTurns: number,
  codeSubmission?: string
): Promise<ApiResponse<{ updatedTranscript: InterviewTurnMessage[]; shouldWrapUp: boolean }>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const candidateMsg: InterviewTurnMessage = {
      role: 'candidate',
      content: candidateText.trim(),
      timestamp: new Date().toISOString(),
      ...(codeSubmission?.trim() ? { codeSubmission: codeSubmission.trim() } : {}),
    };
    const withCandidate = [...transcript, candidateMsg];

    const roleDef = getRoleBySlug(targetRoleSlug as SupportedRoleSlug);
    const schema = Schema.object({
      properties: {
        reply: Schema.string(),
        shouldWrapUp: Schema.boolean(),
        responseMode: Schema.enumString({ enum: ['voice_or_text', 'code', 'written'] }),
        codeStarter: Schema.string(),
      },
      optionalProperties: ['codeStarter'],
    });

    const isLastTurn = currentTurn >= maxTurns;
    const aiRes = await generateStructuredAI<{
      reply: string;
      shouldWrapUp: boolean;
      responseMode?: InterviewResponseMode;
      codeStarter?: string;
    }>({
      systemInstruction: `You are a Staff Engineer conducting a live ${focusArea.replace('_', ' ')} interview for "${roleDef.title}".
Respond naturally in 2-4 sentences (as spoken human dialogue, no markdown lists):
- Briefly react to what the candidate just said (note a strong point or probe a missing edge case).
- ${
        isLastTurn
          ? 'This is the final turn: thank the candidate warmly and let them know you have everything needed to generate their final interview scorecard. Set shouldWrapUp to true and responseMode to "voice_or_text".'
          : `Ask the next progressive follow-up or deeper question (turn ${currentTurn + 1} of ${maxTurns}). For at least 1-2 turns in technical interviews, set responseMode to "code" and provide a short "codeStarter" snippet for them to implement or fix. Otherwise use "voice_or_text" or "written". Set shouldWrapUp to false.`
      }`,
      prompt: JSON.stringify({
        focusArea,
        currentTurn,
        maxTurns,
        transcript: withCandidate.map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.codeSubmission ? { codeSubmission: m.codeSubmission } : {}),
        })),
      }),
      responseSchema: schema,
      validator: validateTurnReply,
      temperature: 0.35,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Failed to get interviewer response.',
        },
      };
    }

    const aiMsg: InterviewTurnMessage = {
      role: 'interviewer',
      content: aiRes.data.reply,
      timestamp: new Date().toISOString(),
      responseMode: aiRes.data.responseMode ?? 'voice_or_text',
      ...(aiRes.data.codeStarter ? { codeStarter: aiRes.data.codeStarter } : {}),
    };
    const updatedTranscript = [...withCandidate, aiMsg];

    await updateDoc(doc(db, 'users', user.uid, 'interviewSessions', sessionId), {
      transcript: updatedTranscript,
    });

    return {
      success: true,
      data: {
        updatedTranscript,
        shouldWrapUp: isLastTurn || aiRes.data.shouldWrapUp,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to continue interview.',
      },
    };
  }
}

export async function finalizeLiveInterview(
  sessionId: string,
  targetRoleSlug: string,
  focusArea: InterviewFocusArea,
  transcript: InterviewTurnMessage[]
): Promise<ApiResponse<FinalInterviewReport>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const roleDef = getRoleBySlug(targetRoleSlug as SupportedRoleSlug);
    const qaPairs: Array<{ question: string; candidateResponse: string; codeSubmission?: string }> = [];
    for (let i = 0; i < transcript.length; i++) {
      if (transcript[i].role === 'interviewer') {
        const nextMsg = transcript[i + 1];
        if (nextMsg && nextMsg.role === 'candidate') {
          qaPairs.push({
            question: transcript[i].content,
            candidateResponse: nextMsg.content,
            ...(nextMsg.codeSubmission ? { codeSubmission: nextMsg.codeSubmission } : {}),
          });
        }
      }
    }

    const reportSchema = Schema.object({
      properties: {
        overallScore: Schema.number(),
        verdict: Schema.enumString({
          enum: ['Strong Hire', 'Hire', 'Lean Hire', 'Needs Practice'],
        }),
        technicalDepth: Schema.number(),
        problemSolving: Schema.number(),
        communicationClarity: Schema.number(),
        architectureAndTradeoffs: Schema.number(),
        summary: Schema.string(),
        strengths: Schema.array({ items: Schema.string() }),
        improvements: Schema.array({ items: Schema.string() }),
        nextSteps: Schema.array({ items: Schema.string() }),
        questionBreakdowns: Schema.array({
          items: Schema.object({
            properties: {
              question: Schema.string(),
              candidateResponse: Schema.string(),
              idealAnswer: Schema.string(),
              feedback: Schema.string(),
              score: Schema.number(),
              status: Schema.enumString({ enum: ['strong', 'partial', 'weak', 'skipped'] }),
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<FinalInterviewReport>({
      systemInstruction: `You are a Principal Hiring Committee Bar-Raiser evaluating a full ${focusArea.replace('_', ' ')} interview for "${roleDef.title}".
Evaluate EVERY Q&A pair in qaPairs strictly and fairly:
- Score 0-25 for off-topic, empty, or incorrect answers; 40-70 for partial answers missing trade-offs/edge cases; 75-100 only for technically accurate, thorough answers.
- For each Q&A pair, provide a concrete "idealAnswer" (what a strong engineer would say/code) and specific "feedback" explaining what was right or missing.
- Never inflate scores.`,
      prompt: JSON.stringify({
        roleTitle: roleDef.title,
        focusArea,
        qaPairs,
      }),
      responseSchema: reportSchema,
      validator: validateFinalReport,
      temperature: 0.15,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Failed to score interview.',
        },
      };
    }

    // Deterministic overallScore & verdict from per-question evaluations
    const breakdowns = (aiRes.data.questionBreakdowns ?? []).map((b, idx) => ({
      ...b,
      question: b.question || qaPairs[idx]?.question || `Question ${idx + 1}`,
      candidateResponse: b.candidateResponse || qaPairs[idx]?.candidateResponse || '',
      ...(qaPairs[idx]?.codeSubmission ? { codeSubmission: qaPairs[idx].codeSubmission } : {}),
    }));

    const deterministicScore =
      breakdowns.length > 0
        ? Math.round(breakdowns.reduce((sum, b) => sum + b.score, 0) / breakdowns.length)
        : Math.round(
            (aiRes.data.technicalDepth +
              aiRes.data.problemSolving +
              aiRes.data.communicationClarity +
              aiRes.data.architectureAndTradeoffs) /
              4
          );

    const deterministicVerdict: FinalInterviewReport['verdict'] =
      deterministicScore >= 85
        ? 'Strong Hire'
        : deterministicScore >= 70
          ? 'Hire'
          : deterministicScore >= 50
            ? 'Lean Hire'
            : 'Needs Practice';

    const finalReport: FinalInterviewReport = {
      ...aiRes.data,
      overallScore: deterministicScore,
      verdict: deterministicVerdict,
      questionBreakdowns: breakdowns,
    };

    await updateDoc(doc(db, 'users', user.uid, 'interviewSessions', sessionId), {
      report: finalReport,
      completedAt: new Date().toISOString(),
    });

    return { success: true, data: finalReport, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to finalize interview.',
      },
    };
  }
}

export interface InterviewHistoryItem {
  sessionId: string;
  roleSlug: string;
  focusArea: InterviewFocusArea;
  completedAt: string;
  report: FinalInterviewReport;
}

export async function fetchInterviewHistory(
  userId: string
): Promise<ApiResponse<InterviewHistoryItem[]>> {
  if (!isFirebaseConfigured) return { success: true, data: [], error: null };
  try {
    const q = query(
      collection(db, 'users', userId, 'interviewSessions'),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    const items: InterviewHistoryItem[] = [];
    for (const d of snap.docs) {
      const data = d.data() as {
        roleSlug?: string;
        focusArea?: InterviewFocusArea;
        completedAt?: string;
        report?: FinalInterviewReport | null;
      };
      if (data.report && data.completedAt) {
        items.push({
          sessionId: d.id,
          roleSlug: data.roleSlug ?? 'software-engineer',
          focusArea: data.focusArea ?? 'technical',
          completedAt: data.completedAt,
          report: data.report,
        });
      }
    }
    return { success: true, data: items, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load interview history.',
      },
    };
  }
}
