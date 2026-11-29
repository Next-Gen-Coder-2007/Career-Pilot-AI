import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import type { ApiResponse, SkillLevel, UserSkill } from '@/types/api';
import type { ExperienceLevel, ProfileRow, UserSkillDoc } from '@/types/database';

export interface OnboardingPayload {
  fullName: string;
  educationLevel: string;
  collegeUniversity: string;
  academicYear: string;
  careerDomain: string;
  targetRoleSlug: string | null;
  customTargetRole: string | null;
  experienceLevel: ExperienceLevel;
  programmingLanguages: string[];
  targetTechStack?: string[];
  weeklyHours: number;
  targetTimeline: string;
  learningPreferences: string[];
  skills: Array<{ skillName: string; category: string; level: SkillLevel }>;
}

function mapSkillDoc(row: UserSkillDoc): UserSkill {
  return {
    skillId: row.id,
    skillName: row.skillName,
    category: row.category,
    level: row.level,
    source: row.source,
    confidenceScore: row.confidenceScore,
    lastVerifiedAt: row.lastVerifiedAt,
  };
}

function skillDocId(skillName: string): string {
  return skillName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

/**
 * Initializes users/{userId} on first registration without overwriting an existing profile.
 */
export async function ensureUserProfileInitialized(
  userId: string,
  email: string | null,
  fullName: string
): Promise<void> {
  if (!isFirebaseConfigured) return;

  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  if (snap.exists()) return;

  const now = new Date().toISOString();
  const initialProfile: ProfileRow = {
    uid: userId,
    id: userId,
    email,
    full_name: fullName.trim(),
    education_level: null,
    college_university: null,
    academic_year: null,
    career_domain: null,
    experience_level: 'student',
    target_role_slug: null,
    custom_target_role: null,
    weekly_hours: 10,
    target_timeline: null,
    programming_languages: [],
    learning_preferences: [],
    interests: [],
    readiness_score: 0,
    onboarding_completed: false,
    onboarding_completed_at: null,
    created_at: now,
    updated_at: now,
  };

  await setDoc(userRef, initialProfile);
}

export async function fetchUserProfileAndSkills(userId: string): Promise<
  ApiResponse<{ profile: ProfileRow | null; skills: UserSkill[] }>
> {
  if (!isFirebaseConfigured) {
    return { success: true, data: { profile: null, skills: [] }, error: null };
  }

  try {
    const userRef = doc(db, 'users', userId);
    const skillsCol = collection(db, 'users', userId, 'skills');

    const [profileSnap, skillsSnap] = await Promise.all([
      getDoc(userRef),
      getDocs(skillsCol),
    ]);

    const profile = profileSnap.exists() ? (profileSnap.data() as ProfileRow) : null;
    const skills = skillsSnap.docs.map((d) => mapSkillDoc(d.data() as UserSkillDoc));

    return { success: true, data: { profile, skills }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load profile.',
      },
    };
  }
}

export async function saveOnboardingProfile(
  userId: string,
  payload: OnboardingPayload
): Promise<ApiResponse<{ profile: ProfileRow; skills: UserSkill[] }>> {
  if (!isFirebaseConfigured) {
    return {
      success: false,
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Firebase is not configured.' },
    };
  }

  try {
    const now = new Date().toISOString();
    const userRef = doc(db, 'users', userId);
    const existingSnap = await getDoc(userRef);
    const existingData = existingSnap.exists() ? (existingSnap.data() as ProfileRow) : null;

    const updatedProfile: ProfileRow = {
      uid: userId,
      id: userId,
      email: existingData?.email ?? null,
      full_name: payload.fullName.trim(),
      education_level: payload.educationLevel,
      college_university: payload.collegeUniversity.trim(),
      academic_year: payload.academicYear,
      career_domain: payload.careerDomain,
      target_role_slug: payload.targetRoleSlug,
      custom_target_role: payload.customTargetRole?.trim() || null,
      experience_level: payload.experienceLevel,
      programming_languages: payload.programmingLanguages,
      target_tech_stack: payload.targetTechStack ?? [],
      weekly_hours: payload.weeklyHours,
      target_timeline: payload.targetTimeline,
      learning_preferences: payload.learningPreferences,
      interests: [payload.careerDomain, ...payload.learningPreferences].filter(Boolean),
      readiness_score: existingData?.readiness_score ?? 0,
      onboarding_completed: true,
      onboarding_completed_at: existingData?.onboarding_completed_at ?? now,
      created_at: existingData?.created_at ?? now,
      updated_at: now,
    };

    await setDoc(userRef, updatedProfile, { merge: true });

    if (payload.skills.length > 0) {
      const batch = writeBatch(db);
      for (const s of payload.skills) {
        const sid = skillDocId(s.skillName);
        const skillRef = doc(db, 'users', userId, 'skills', sid);
        const skillDoc: UserSkillDoc = {
          id: sid,
          skillName: s.skillName.trim(),
          category: s.category || 'Technical',
          level: s.level,
          source: 'self_reported',
          confidenceScore: s.level === 'advanced' ? 75 : s.level === 'intermediate' ? 60 : 45,
          lastVerifiedAt: null,
          updatedAt: now,
        };
        batch.set(skillRef, skillDoc, { merge: true });
      }
      await batch.commit();
    }

    const skillsSnap = await getDocs(collection(db, 'users', userId, 'skills'));
    const skills = skillsSnap.docs.map((d) => mapSkillDoc(d.data() as UserSkillDoc));

    return {
      success: true,
      data: { profile: updatedProfile, skills },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to save onboarding profile.',
      },
    };
  }
}

export async function updateTargetRole(
  userId: string,
  targetRoleSlug: string
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return { success: true, data: null, error: null };

  try {
    await updateDoc(doc(db, 'users', userId), {
      target_role_slug: targetRoleSlug,
      custom_target_role: null,
      updated_at: new Date().toISOString(),
    });
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to update target role.',
      },
    };
  }
}
