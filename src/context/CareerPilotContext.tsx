import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { notify } from '@/lib/feedback';
import type { SkillLevel, SkillSource, UserSkill } from '@/types/api';
import type { SupportedRoleSlug } from '@/types/career';
import { computeReadiness, computeSkillGaps, getRoleBySlug } from '@/lib/career-data';
import { useAuth } from '@/hooks/useAuth';
import { updateTargetRole } from '@/services/profile.service';

interface CareerPilotContextValue {
  targetRoleSlug: SupportedRoleSlug | null;
  hasTargetRole: boolean;
  weeklyHours: number;
  skills: UserSkill[];
  setTargetRoleSlug: (slug: SupportedRoleSlug) => Promise<void>;
  setWeeklyHours: (hours: number) => void;
  upsertSkill: (skillName: string, category: string, level: SkillLevel, source: SkillSource) => void;
}

const CareerPilotContext = createContext<CareerPilotContextValue | null>(null);

export function CareerPilotProvider({ children }: { children: ReactNode }) {
  const { user, profile, remoteSkills, refreshProfile } = useAuth();
  const [targetRoleSlug, setTargetRoleSlugState] =
    useState<SupportedRoleSlug | null>(null);
  const [weeklyHours, setWeeklyHours] = useState<number>(10);
  const [skills, setSkills] = useState<UserSkill[]>([]);

  useEffect(() => {
    if (!profile) {
      setTargetRoleSlugState(null);
      return;
    }
    const roleSlug = (profile.target_role_slug as SupportedRoleSlug | null) ?? null;
    setTargetRoleSlugState(roleSlug);
    setWeeklyHours(profile.weekly_hours || 10);
  }, [profile]);

  useEffect(() => {
    setSkills(remoteSkills);
  }, [remoteSkills]);

  const setTargetRoleSlug = async (slug: SupportedRoleSlug) => {
    setTargetRoleSlugState(slug);
    if (user) {
      const res = await updateTargetRole(user.uid, slug);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      await refreshProfile();
    }
    notify.success(`Target role updated to ${getRoleBySlug(slug).title}`);
  };

  const upsertSkill = (
    skillName: string,
    category: string,
    level: SkillLevel,
    source: SkillSource
  ) => {
    setSkills((prev) => {
      const idx = prev.findIndex(
        (s) => s.skillName.toLowerCase() === skillName.toLowerCase()
      );
      const nextItem: UserSkill = {
        skillId: idx >= 0 ? prev[idx].skillId : `skill-${skillName.toLowerCase()}`,
        skillName,
        category,
        level,
        source,
        confidenceScore: source === 'demonstrated' ? 90 : 55,
        lastVerifiedAt: source === 'demonstrated' ? new Date().toISOString() : null,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });
  };

  const value = useMemo(
    () => ({
      targetRoleSlug,
      hasTargetRole: Boolean(targetRoleSlug),
      weeklyHours,
      skills,
      setTargetRoleSlug,
      setWeeklyHours,
      upsertSkill,
    }),
    [targetRoleSlug, weeklyHours, skills]
  );

  return (
    <CareerPilotContext.Provider value={value}>{children}</CareerPilotContext.Provider>
  );
}

export function useCareerPilot() {
  const ctx = useContext(CareerPilotContext);
  if (!ctx) {
    throw new Error('useCareerPilot must be used within CareerPilotProvider');
  }
  const role = getRoleBySlug(ctx.targetRoleSlug ?? 'full-stack-developer');
  const readiness = ctx.hasTargetRole
    ? computeReadiness(role, ctx.skills)
    : {
        overallScore: 0,
        demonstratedScore: 0,
        selfReportedScore: 0,
        metCompetencies: 0,
        totalCompetencies: 0,
      };
  const skillGaps = ctx.hasTargetRole ? computeSkillGaps(role, ctx.skills) : [];

  return {
    ...ctx,
    role,
    readiness,
    skillGaps,
  };
}
