import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
import { computeSkillGaps, getRoleBySlug } from '@/lib/career-data';
import type { SupportedRoleSlug } from '@/types/career';
import type {
  ApiResponse,
  GenerateRoadmapResponse,
  RoadmapMilestoneDTO,
  RoadmapTaskDTO,
} from '@/types/api';
import type {
  MilestoneStatus,
  ProfileRow,
  RoadmapDoc,
  UserSkillDoc,
} from '@/types/database';

interface GeneratedRoadmapPayload {
  title: string;
  totalEstimatedWeeks: number;
  milestones: Array<{
    orderIndex: number;
    phaseName: string;
    weekLabel: string;
    title: string;
    description: string;
    targetSkill: string;
    estimatedHours: number;
    learningObjectives: string[];
    tasks: Array<{
      id: string;
      title: string;
      type: 'theory' | 'coding' | 'practice' | 'revision' | 'project';
    }>;
    practicalExercises: string[];
    completionCriteria: string;
    expectedOutcome: string;
    resources: Array<{ title: string; type: 'docs' | 'course' | 'practice' }>;
  }>;
}

function validateGeneratedRoadmap(raw: unknown): GeneratedRoadmapPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.title !== 'string' ||
    typeof obj.totalEstimatedWeeks !== 'number' ||
    !Array.isArray(obj.milestones) ||
    obj.milestones.length < 4
  ) {
    return null;
  }
  return obj as unknown as GeneratedRoadmapPayload;
}

export async function fetchActiveRoadmap(
  userId: string,
  targetRoleSlug?: string
): Promise<ApiResponse<GenerateRoadmapResponse | null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    const q = query(collection(db, 'users', userId, 'roadmaps'), where('isActive', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) return { success: true, data: null, error: null };

    const matching = snap.docs
      .map((d) => ({ docId: d.id, data: d.data() as RoadmapDoc }))
      .filter((item) => !targetRoleSlug || item.data.roleSlug === targetRoleSlug)
      .sort((a, b) => (b.data.createdAt ?? '').localeCompare(a.data.createdAt ?? ''));

    if (matching.length === 0) return { success: true, data: null, error: null };

    const { docId, data: rm } = matching[0];
    return {
      success: true,
      data: {
        roadmapId: docId,
        targetRoleSlug: rm.roleSlug,
        totalEstimatedWeeks: rm.totalEstimatedWeeks,
        milestones: rm.milestones ?? [],
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load roadmap.',
      },
    };
  }
}

export async function generatePersonalizedRoadmap(
  targetRoleSlug: string,
  weeklyHours: number,
  forceRegenerate = false
): Promise<ApiResponse<GenerateRoadmapResponse>> {
  const user = auth.currentUser;
  if (!isFirebaseConfigured || !user) {
    return {
      success: false,
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'You must be signed in.' },
    };
  }

  try {
    if (!forceRegenerate) {
      const existing = await fetchActiveRoadmap(user.uid, targetRoleSlug);
      if (existing.success && existing.data) {
        return { success: true, data: existing.data, error: null };
      }
    }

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
        title: Schema.string(),
        totalEstimatedWeeks: Schema.number(),
        milestones: Schema.array({
          items: Schema.object({
            properties: {
              orderIndex: Schema.number(),
              phaseName: Schema.string(),
              weekLabel: Schema.string(),
              title: Schema.string(),
              description: Schema.string(),
              targetSkill: Schema.string(),
              estimatedHours: Schema.number(),
              learningObjectives: Schema.array({ items: Schema.string() }),
              tasks: Schema.array({
                items: Schema.object({
                  properties: {
                    id: Schema.string(),
                    title: Schema.string(),
                    type: Schema.enumString({
                      enum: ['theory', 'coding', 'practice', 'revision', 'project'],
                    }),
                  },
                }),
              }),
              practicalExercises: Schema.array({ items: Schema.string() }),
              completionCriteria: Schema.string(),
              expectedOutcome: Schema.string(),
              resources: Schema.array({
                items: Schema.object({
                  properties: {
                    title: Schema.string(),
                    type: Schema.enumString({ enum: ['docs', 'course', 'practice'] }),
                  },
                }),
              }),
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GeneratedRoadmapPayload>({
      systemInstruction: `You are a Principal Learning Experience Architect designing a personalized, execution-ready career roadmap for "${roleDef.title}".

Roadmap design rules:
1. Generate 6 to 8 structured milestones across 3 clear phases:
   - Phase 1: Core Foundations & Critical Gaps
   - Phase 2: Production Engineering & Role Depth
   - Phase 3: Capstone Integration & Interview Readiness
2. If the candidate specifies targetTechStack, programmingLanguages, or customTargetRole, anchor EVERY milestone, task, exercise, and resource strictly to THEIR chosen stack—do NOT force unrelated default frameworks. Use prioritizedSkillGaps and requiredCompetencies as supporting benchmarks where relevant.
3. Make every milestone concrete and actionable:
   - 4 to 6 specific "tasks" per milestone (balance theory, coding, practice, revision, project — no vague "Learn X" tasks; specify exact concepts, APIs, or mini-builds).
   - 2 to 3 hands-on "practicalExercises" tied to each competency's practicalEvidence.
   - Measurable "completionCriteria" and realistic "expectedOutcome".
   - 2 to 3 real, named official "resources" (e.g., official docs, well-known books/courses — NEVER invent URLs).
4. Calibrate "estimatedHours" per milestone, "weekLabel" (e.g., "Weeks 1-2"), and "totalEstimatedWeeks" accurately to the user's weeklyHours (${weeklyHours} hrs/week) and targetTimeline.`,
      prompt: JSON.stringify({
        targetRoleSlug,
        roleTitle: profile?.custom_target_role || roleDef.title,
        roleSummary: roleDef.summary,
        weeklyHours,
        targetTimeline: profile?.target_timeline ?? '3-6 Months',
        experienceLevel: profile?.experience_level ?? 'student',
        programmingLanguages: profile?.programming_languages ?? [],
        targetTechStack: profile?.target_tech_stack ?? [],
        learningPreferences: profile?.learning_preferences ?? ['Hands-on Projects'],
        requiredCompetencies: roleDef.competencies.map((c) => ({
          skillName: c.skillName,
          category: c.category,
          requiredLevel: c.requiredLevel,
          weight: c.weight,
          practicalEvidence: c.practicalEvidence,
        })),
        prioritizedSkillGaps: skillGaps.map((g) => ({
          skillName: g.skillName,
          currentLevel: g.currentLevel,
          requiredLevel: g.requiredLevel,
          source: g.source,
          gapSeverity: g.gapSeverity,
          recommendedAction: g.recommendedAction,
        })),
      }),
      responseSchema,
      validator: validateGeneratedRoadmap,
      temperature: 0.25,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Roadmap generation failed.',
        },
      };
    }

    // Deactivate previous active roadmaps
    const prevSnap = await getDocs(
      query(collection(db, 'users', user.uid, 'roadmaps'), where('isActive', '==', true))
    );
    if (!prevSnap.empty) {
      const batch = writeBatch(db);
      prevSnap.docs.forEach((d) => batch.update(d.ref, { isActive: false }));
      await batch.commit();
    }

    const now = new Date().toISOString();
    const milestones: RoadmapMilestoneDTO[] = aiRes.data.milestones.map((m, idx) => ({
      id: `ms-${Date.now()}-${idx + 1}`,
      orderIndex: m.orderIndex,
      phaseName: m.phaseName,
      weekLabel: m.weekLabel,
      title: m.title,
      description: m.description,
      targetSkill: m.targetSkill,
      estimatedHours: Math.max(1, Math.round(m.estimatedHours)),
      learningObjectives: m.learningObjectives,
      tasks: m.tasks.map((t) => ({ ...t, completed: false })),
      practicalExercises: m.practicalExercises,
      completionCriteria: m.completionCriteria,
      expectedOutcome: m.expectedOutcome,
      resources: m.resources,
      status: 'not_started',
    }));

    const rmRef = await addDoc(collection(db, 'users', user.uid, 'roadmaps'), {
      roleSlug: targetRoleSlug,
      title: aiRes.data.title,
      totalEstimatedWeeks: Math.max(1, Math.round(aiRes.data.totalEstimatedWeeks)),
      isActive: true,
      milestones,
      createdAt: now,
      updatedAt: now,
    });

    await updateDoc(rmRef, { id: rmRef.id });

    return {
      success: true,
      data: {
        roadmapId: rmRef.id,
        targetRoleSlug,
        totalEstimatedWeeks: Math.max(1, Math.round(aiRes.data.totalEstimatedWeeks)),
        milestones,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to generate roadmap.',
      },
    };
  }
}

export async function persistRoadmapMilestones(
  roadmapId: string,
  userId: string,
  milestones: RoadmapMilestoneDTO[]
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    await updateDoc(doc(db, 'users', userId, 'roadmaps', roadmapId), {
      milestones,
      updatedAt: new Date().toISOString(),
    });
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to update roadmap.',
      },
    };
  }
}

export function applyTaskToggleToMilestones(
  milestones: RoadmapMilestoneDTO[],
  milestoneId: string,
  taskId: string
): { nextMilestones: RoadmapMilestoneDTO[]; nextStatus: MilestoneStatus } {
  let nextStatus: MilestoneStatus = 'not_started';
  const nextMilestones = milestones.map((m) => {
    if (m.id !== milestoneId || !m.tasks) return m;
    const nextTasks: RoadmapTaskDTO[] = m.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.completed);
    const anyDone = nextTasks.some((t) => t.completed);
    nextStatus = allDone ? 'completed' : anyDone ? 'in_progress' : 'not_started';
    return { ...m, tasks: nextTasks, status: nextStatus };
  });
  return { nextMilestones, nextStatus };
}
