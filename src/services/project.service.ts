import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  type QueryConstraint,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Schema } from 'firebase/ai';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { generateStructuredAI } from '@/lib/ai';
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
    status: p.status,
    repoUrl: p.repo_url,
  };
}

export async function fetchUserProjects(
  userId: string,
  targetRoleSlug?: string
): Promise<ApiResponse<ProjectRecommendationDTO[]>> {
  if (!isFirebaseConfigured) return { success: true, data: [], error: null };

  try {
    const constraints: QueryConstraint[] = [orderBy('created_at', 'asc')];
    if (targetRoleSlug) {
      constraints.unshift(where('role_slug', '==', targetRoleSlug));
    }
    const q = query(collection(db, 'users', userId, 'projects'), ...constraints);
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ ...(d.data() as PortfolioProjectRow), id: d.id }));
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
            },
          }),
        }),
      },
    });

    const aiRes = await generateStructuredAI<GeneratedProjectsPayload>({
      systemInstruction:
        'You are a Senior Engineering Mentor. Recommend 3 to 5 progressive portfolio projects (starter, intermediate, capstone) closing the student missing competencies. NEVER recommend generic CRUD, weather, or basic chatbot apps. NEVER invent GitHub URLs.',
      prompt: JSON.stringify({
        targetRoleSlug,
        experienceLevel: profile?.experience_level ?? 'student',
        programmingLanguages: profile?.programming_languages ?? [],
        skills: skills.map((s) => ({
          skillName: s.skillName,
          level: s.level,
          source: s.source,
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
        status: 'saved',
        repo_url: null,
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

export async function updateProjectStatusAndVerifySkills(
  project: ProjectRecommendationDTO,
  userId: string,
  nextStatus: ProjectStatus,
  repoUrl?: string
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    const now = new Date().toISOString();
    await updateDoc(doc(db, 'users', userId, 'projects', project.id), {
      status: nextStatus,
      ...(repoUrl !== undefined ? { repo_url: repoUrl.trim() || null } : {}),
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
