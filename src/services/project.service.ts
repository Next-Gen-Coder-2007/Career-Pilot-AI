import {
  addDoc,
  collection,
  deleteDoc,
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
  ProjectRecommendationDTO,
  RecommendProjectsResponse,
} from '@/types/api';
import type {
  PortfolioProjectRow,
  ProfileRow,
  ProjectStatus,
  UserSkillDoc,
} from '@/types/database';

interface GeneratedProjectsPayload {
  projects: Array<{
    title: string;
    difficulty: 'starter' | 'intermediate' | 'capstone';
    problemStatement: string;
    whyRelevant: string;
    estimatedHours: number;
    techStack: string[];
    targetSkills: string[];
    coreFeatures: string[];
    advancedFeatures: string[];
    expectedOutcome: string;
    deliverables: string[];
    evaluationCriteria: string[];
    architectureOverview: string;
    implementationSteps: string[];
  }>;
}

function validateGeneratedProjects(raw: unknown): GeneratedProjectsPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { projects?: unknown };
  if (!Array.isArray(obj.projects) || obj.projects.length < 3 || obj.projects.length > 5) {
    return null;
  }
  return obj as GeneratedProjectsPayload;
}

function mapProjectRow(p: PortfolioProjectRow): ProjectRecommendationDTO {
  return {
    id: p.id,
    title: p.title,
    difficulty: p.difficulty,
    problemStatement: p.problem_statement,
    whyRelevant: p.why_relevant ?? undefined,
    estimatedHours: p.estimated_hours,
    techStack: p.tech_stack ?? [],
    targetSkills: p.target_skills ?? [],
    coreFeatures: p.core_features ?? [],
    advancedFeatures: p.advanced_features ?? [],
    expectedOutcome: p.expected_outcome ?? undefined,
    deliverables: p.deliverables ?? [],
    evaluationCriteria: p.evaluation_criteria ?? [],
    architectureOverview: p.architecture_overview ?? undefined,
    implementationSteps: p.implementation_steps ?? [],
    completedItems: p.completed_items ?? [],
    buildNotes: p.build_notes ?? '',
    status: p.status,
    repoUrl: p.repo_url,
    demoUrl: p.demo_url ?? null,
    isCustom: p.is_custom ?? false,
  };
}

export async function fetchUserProjects(
  userId: string,
  targetRoleSlug?: string
): Promise<ApiResponse<ProjectRecommendationDTO[]>> {
  if (!isFirebaseConfigured) return { success: true, data: [], error: null };

  try {
    const q = targetRoleSlug
      ? query(collection(db, 'users', userId, 'projects'), where('role_slug', '==', targetRoleSlug))
      : collection(db, 'users', userId, 'projects');
    const snap = await getDocs(q);
    const rows = snap.docs
      .map((d) => ({ ...(d.data() as PortfolioProjectRow), id: d.id }))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    return { success: true, data: rows.map(mapProjectRow), error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load projects.',
      },
    };
  }
}

export async function generateProjectRecommendations(
  targetRoleSlug: string,
  forceRegenerate = false
): Promise<ApiResponse<RecommendProjectsResponse>> {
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
      const existing = await fetchUserProjects(user.uid, targetRoleSlug);
      if (existing.success && existing.data && existing.data.length > 0) {
        return { success: true, data: { projects: existing.data }, error: null };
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
        projects: Schema.array({
          items: Schema.object({
            properties: {
              title: Schema.string(),
              difficulty: Schema.enumString({ enum: ['starter', 'intermediate', 'capstone'] }),
              problemStatement: Schema.string(),
              whyRelevant: Schema.string(),
              estimatedHours: Schema.number(),
              techStack: Schema.array({ items: Schema.string() }),
              targetSkills: Schema.array({ items: Schema.string() }),
              coreFeatures: Schema.array({ items: Schema.string() }),
              advancedFeatures: Schema.array({ items: Schema.string() }),
              expectedOutcome: Schema.string(),
              deliverables: Schema.array({ items: Schema.string() }),
              evaluationCriteria: Schema.array({ items: Schema.string() }),
              architectureOverview: Schema.string(),
              implementationSteps: Schema.array({ items: Schema.string() }),
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GeneratedProjectsPayload>({
      systemInstruction: `You are a Principal Engineering Mentor designing portfolio projects for "${profile?.custom_target_role || roleDef.title}". Recommend 3 to 5 progressive portfolio projects (starter, intermediate, capstone) whose "techStack" and "targetSkills" strictly match the candidate's targetTechStack, programmingLanguages, and prioritizedSkillGaps—never default to unrelated frameworks unless selected. Include a concise architectureOverview (components, data flow, key trade-offs) and 4-6 ordered implementationSteps. NEVER recommend generic CRUD, weather, or basic chatbot apps. NEVER invent GitHub URLs.`,
      prompt: JSON.stringify({
        targetRoleSlug,
        roleTitle: profile?.custom_target_role || roleDef.title,
        roleSummary: roleDef.summary,
        experienceLevel: profile?.experience_level ?? 'student',
        programmingLanguages: profile?.programming_languages ?? [],
        targetTechStack: profile?.target_tech_stack ?? [],
        requiredCompetencies: roleDef.competencies.map((c) => ({
          skillName: c.skillName,
          category: c.category,
          requiredLevel: c.requiredLevel,
          practicalEvidence: c.practicalEvidence,
        })),
        prioritizedSkillGaps: skillGaps.map((g) => ({
          skillName: g.skillName,
          currentLevel: g.currentLevel,
          requiredLevel: g.requiredLevel,
          gapSeverity: g.gapSeverity,
        })),
      }),
      responseSchema,
      validator: validateGeneratedProjects,
      temperature: 0.3,
    });

    if (aiRes.error || !aiRes.data) {
      return {
        success: false,
        data: null,
        error: {
          code: 'AI_GENERATION_FAILED',
          message: aiRes.error ?? 'Project recommendation failed.',
        },
      };
    }

    if (forceRegenerate) {
      const savedSnap = await getDocs(
        query(
          collection(db, 'users', user.uid, 'projects'),
          where('role_slug', '==', targetRoleSlug),
          where('status', '==', 'saved')
        )
      );
      if (!savedSnap.empty) {
        const batch = writeBatch(db);
        savedSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const now = new Date().toISOString();
    const created: ProjectRecommendationDTO[] = [];

    for (const p of aiRes.data.projects) {
      const row: Omit<PortfolioProjectRow, 'id'> = {
        user_id: user.uid,
        role_slug: targetRoleSlug,
        title: p.title,
        difficulty: p.difficulty,
        problem_statement: p.problemStatement,
        why_relevant: p.whyRelevant,
        estimated_hours: Math.max(4, Math.round(p.estimatedHours)),
        tech_stack: p.techStack,
        target_skills: p.targetSkills,
        core_features: p.coreFeatures,
        advanced_features: p.advancedFeatures,
        expected_outcome: p.expectedOutcome,
        deliverables: p.deliverables,
        evaluation_criteria: p.evaluationCriteria,
        architecture_overview: p.architectureOverview ?? null,
        implementation_steps: p.implementationSteps ?? [],
        completed_items: [],
        build_notes: '',
        status: 'saved',
        repo_url: null,
        demo_url: null,
        is_custom: false,
        created_at: now,
        updated_at: now,
      };
      const ref = await addDoc(collection(db, 'users', user.uid, 'projects'), row);
      await updateDoc(ref, { id: ref.id });
      created.push(mapProjectRow({ ...row, id: ref.id }));
    }

    return { success: true, data: { projects: created }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to recommend projects.',
      },
    };
  }
}

export function isValidOptionalHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function toggleProjectChecklistItem(
  projectId: string,
  userId: string,
  completedItems: string[]
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };
  try {
    await updateDoc(doc(db, 'users', userId, 'projects', projectId), {
      completed_items: completedItems,
      updated_at: new Date().toISOString(),
    });
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to update checklist.',
      },
    };
  }
}

export async function updateProjectDetails(
  projectId: string,
  userId: string,
  updates: {
    repoUrl?: string;
    demoUrl?: string;
    buildNotes?: string;
  }
): Promise<ApiResponse<null>> {
  if (updates.repoUrl !== undefined && !isValidOptionalHttpUrl(updates.repoUrl)) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Repository URL must start with http:// or https://',
      },
    };
  }
  if (updates.demoUrl !== undefined && !isValidOptionalHttpUrl(updates.demoUrl)) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Live Demo URL must start with http:// or https://',
      },
    };
  }

  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    await updateDoc(doc(db, 'users', userId, 'projects', projectId), {
      ...(updates.repoUrl !== undefined ? { repo_url: updates.repoUrl.trim() || null } : {}),
      ...(updates.demoUrl !== undefined ? { demo_url: updates.demoUrl.trim() || null } : {}),
      ...(updates.buildNotes !== undefined ? { build_notes: updates.buildNotes } : {}),
      updated_at: new Date().toISOString(),
    });
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to save project details.',
      },
    };
  }
}

export interface CreateCustomProjectInput {
  title: string;
  difficulty: 'starter' | 'intermediate' | 'capstone';
  problemStatement: string;
  estimatedHours: number;
  techStack: string[];
  targetSkills: string[];
  deliverables: string[];
  repoUrl?: string;
  demoUrl?: string;
}

export async function createCustomProject(
  userId: string,
  targetRoleSlug: string,
  input: CreateCustomProjectInput
): Promise<ApiResponse<ProjectRecommendationDTO>> {
  if (!input.title.trim() || !input.problemStatement.trim()) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Project title and problem statement are required.',
      },
    };
  }
  if (input.repoUrl && !isValidOptionalHttpUrl(input.repoUrl)) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Repository URL must use http:// or https://' },
    };
  }
  if (input.demoUrl && !isValidOptionalHttpUrl(input.demoUrl)) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Live Demo URL must use http:// or https://' },
    };
  }
  if (!isFirebaseConfigured) {
    return {
      success: false,
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Firebase is not configured.' },
    };
  }

  try {
    const now = new Date().toISOString();
    const row: Omit<PortfolioProjectRow, 'id'> = {
      user_id: userId,
      role_slug: targetRoleSlug,
      title: input.title.trim(),
      difficulty: input.difficulty,
      problem_statement: input.problemStatement.trim(),
      why_relevant: 'Custom portfolio build added by candidate.',
      estimated_hours: Math.max(2, Math.round(input.estimatedHours || 10)),
      tech_stack: input.techStack,
      target_skills: input.targetSkills,
      core_features: input.deliverables,
      advanced_features: [],
      expected_outcome: 'Demonstrated production implementation in portfolio.',
      deliverables: input.deliverables,
      evaluation_criteria: [
        'Clean modular architecture and typed interfaces',
        'Working deployment or reproducible README setup',
        'Error handling and edge-case coverage',
      ],
      architecture_overview: null,
      implementation_steps: [],
      completed_items: [],
      build_notes: '',
      status: 'in_progress',
      repo_url: input.repoUrl?.trim() || null,
      demo_url: input.demoUrl?.trim() || null,
      is_custom: true,
      created_at: now,
      updated_at: now,
    };

    const ref = await addDoc(collection(db, 'users', userId, 'projects'), row);
    await updateDoc(ref, { id: ref.id });
    return { success: true, data: mapProjectRow({ ...row, id: ref.id }), error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to create project.',
      },
    };
  }
}

export async function deleteProject(
  projectId: string,
  userId: string
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };
  try {
    await deleteDoc(doc(db, 'users', userId, 'projects', projectId));
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to delete project.',
      },
    };
  }
}

export async function updateProjectStatusAndVerifySkills(
  project: ProjectRecommendationDTO,
  userId: string,
  nextStatus: ProjectStatus,
  repoUrl?: string,
  demoUrl?: string,
  buildNotes?: string
): Promise<ApiResponse<null>> {
  if (repoUrl !== undefined && !isValidOptionalHttpUrl(repoUrl)) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Repository URL must use http:// or https://' },
    };
  }
  if (demoUrl !== undefined && !isValidOptionalHttpUrl(demoUrl)) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Live Demo URL must use http:// or https://' },
    };
  }
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    const now = new Date().toISOString();
    await updateDoc(doc(db, 'users', userId, 'projects', project.id), {
      status: nextStatus,
      ...(repoUrl !== undefined ? { repo_url: repoUrl.trim() || null } : {}),
      ...(demoUrl !== undefined ? { demo_url: demoUrl.trim() || null } : {}),
      ...(buildNotes !== undefined ? { build_notes: buildNotes } : {}),
      updated_at: now,
    });

    if (nextStatus === 'completed' && project.targetSkills.length > 0) {
      const level =
        project.difficulty === 'capstone'
          ? 'advanced'
          : project.difficulty === 'intermediate'
            ? 'intermediate'
            : 'beginner';

      const batch = writeBatch(db);
      for (const skillName of project.targetSkills) {
        const sid = skillName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const skillRef = doc(db, 'users', userId, 'skills', sid);
        const skillDoc: UserSkillDoc = {
          id: sid,
          skillName,
          category: 'Portfolio Verified',
          level,
          source: 'demonstrated',
          confidenceScore: project.difficulty === 'capstone' ? 92 : 82,
          lastVerifiedAt: now,
          updatedAt: now,
        };
        batch.set(skillRef, skillDoc, { merge: true });
      }
      await batch.commit();
    }

    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to update project status.',
      },
    };
  }
}
