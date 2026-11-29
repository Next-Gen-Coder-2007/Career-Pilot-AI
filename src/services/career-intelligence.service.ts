import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
import type { AnalyzeCareerFitResponse, ApiResponse } from '@/types/api';
import type {
  AssessmentDoc,
  PortfolioProjectRow,
  ProfileRow,
  UserSkillDoc,
} from '@/types/database';

function validateCareerFitPayload(raw: unknown): AnalyzeCareerFitResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.recommendations) || !obj.insights || typeof obj.insights !== 'object') {
    return null;
  }
  return obj as unknown as AnalyzeCareerFitResponse;
}

export async function analyzeCareerIntelligence(): Promise<
  ApiResponse<AnalyzeCareerFitResponse>
> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    const [profileSnap, skillsSnap, assessmentsSnap, projectsSnap] = await Promise.all([
      getDoc(doc(db, 'users', user.uid)),
      getDocs(collection(db, 'users', user.uid, 'skills')),
      getDocs(
        query(
          collection(db, 'users', user.uid, 'assessments'),
          where('status', '==', 'completed')
        )
      ),
      getDocs(collection(db, 'users', user.uid, 'projects')),
    ]);

    const profile = profileSnap.exists() ? (profileSnap.data() as ProfileRow) : null;
    const skills = skillsSnap.docs.map((d) => d.data() as UserSkillDoc);
    const assessments = assessmentsSnap.docs
      .map((d) => d.data() as AssessmentDoc)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
      .slice(0, 3);
    const projects = projectsSnap.docs.map((d) => d.data() as PortfolioProjectRow);

    const responseSchema = Schema.object({
      properties: {
        recommendations: Schema.array({
          items: Schema.object({
            properties: {
              roleSlug: Schema.string(),
              roleTitle: Schema.string(),
              fitScore: Schema.number(),
              rationale: Schema.string(),
              matchingSkills: Schema.array({ items: Schema.string() }),
              keyGaps: Schema.array({ items: Schema.string() }),
            },
          }),
        }),
        insights: Schema.object({
          properties: {
            strengths: Schema.array({ items: Schema.string() }),
            criticalWeaknesses: Schema.array({ items: Schema.string() }),
            missingCompetencies: Schema.array({ items: Schema.string() }),
            prioritySkills: Schema.array({
              items: Schema.object({
                properties: {
                  skillName: Schema.string(),
                  reason: Schema.string(),
                },
              }),
            }),
            preparationSequence: Schema.array({
              items: Schema.object({
                properties: {
                  step: Schema.number(),
                  focus: Schema.string(),
                  rationale: Schema.string(),
                },
              }),
            }),
          },
        }),
      },
    });

    const aiRes = await generateStructuredAI<AnalyzeCareerFitResponse>({
      systemInstruction:
        'You are a Senior Career Intelligence Engineer. Analyze the student profile, demonstrated vs self-reported skills, assessment evidence, and projects. Every insight must explain WHY it exists using actual evidence.',
      prompt: JSON.stringify({
        profile: {
          educationLevel: profile?.education_level,
          targetRoleSlug: profile?.target_role_slug,
          weeklyHours: profile?.weekly_hours,
          targetTimeline: profile?.target_timeline,
        },
        skills,
        recentAssessments: assessments.map((a) => ({
          roleSlug: a.roleSlug,
          overallScore: a.overallScore,
          feedbackSummary: a.feedbackSummary,
        })),
        projects: projects.map((p) => ({
          title: p.title,
          difficulty: p.difficulty,
          status: p.status,
          targetSkills: p.target_skills,
        })),
      }),
      responseSchema,
      validator: validateCareerFitPayload,
      temperature: 0.2,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Career intelligence analysis failed.',
        },
      };
    }

    return { success: true, data: aiRes.data, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Career intelligence failed.',
      },
    };
  }
}
