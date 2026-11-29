import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  Code2,
  GraduationCap,
  Plus,
  X,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import { CAREER_ROLES } from '@/lib/career-data';
import { saveOnboardingProfile } from '@/services/profile.service';
import type { SkillLevel } from '@/types/api';
import type { ExperienceLevel } from '@/types/database';
import type { SupportedRoleSlug } from '@/types/career';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';

const EDUCATION_LEVELS = ['High School', 'Undergraduate', 'Graduate', 'Bootcamp', 'Self-Taught'];
const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', 'Final Year', 'Recent Graduate', 'Working / Transitioning'];
const CAREER_DOMAINS = ['Web & Software Engineering', 'AI & Data Science', 'Cloud & DevOps', 'Cybersecurity'];
const COMMON_LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Java', 'C++', 'Go', 'SQL', 'Rust'];
const TIMELINES = ['1–3 Months', '3–6 Months', '6–12 Months', '12+ Months'];
const LEARNING_PREFERENCES = [
  'Hands-on Projects',
  'Interactive Coding Labs',
  'Official Documentation',
  'Structured Video Courses',
  'Mock Technical Interviews',
];
const SKILL_LEVELS: Array<Exclude<SkillLevel, 'none'>> = ['beginner', 'intermediate', 'advanced'];

const COMMON_TECH_STACK = [
  'React',
  'Next.js',
  'Angular',
  'Vue',
  'Node.js',
  'FastAPI',
  'Django',
  'Spring Boot',
  'PostgreSQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'PyTorch',
  'Flutter',
];

interface OnboardingDraft {
  step: number;
  fullName: string;
  educationLevel: string;
  collegeUniversity: string;
  academicYear: string;
  careerDomain: string;
  targetRoleSlug: string;
  customTargetRole: string;
  experienceLevel: ExperienceLevel;
  programmingLanguages: string[];
  targetTechStack: string[];
  skills: Array<{ skillName: string; category: string; level: SkillLevel }>;
  weeklyHours: string;
  targetTimeline: string;
  learningPreferences: string[];
}

export function OnboardingAssessmentPage() {
  const navigate = useNavigate();
  const { user, profile, remoteSkills, refreshProfile } = useAuth();
  const { setTargetRoleSlug, setWeeklyHours } = useCareerPilot();

  const draftKey = user ? `careerpilot_onboarding_draft_${user.uid}` : 'careerpilot_onboarding_draft';

  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    const baseDraft: OnboardingDraft = {
      step: 1,
      fullName: profile?.full_name || user?.displayName || '',
      educationLevel: profile?.education_level || '',
      collegeUniversity: profile?.college_university || '',
      academicYear: profile?.academic_year || '',
      careerDomain: profile?.career_domain || '',
      targetRoleSlug: profile?.target_role_slug || '',
      customTargetRole: profile?.custom_target_role || '',
      experienceLevel: profile?.experience_level || 'student',
      programmingLanguages: profile?.programming_languages || [],
      targetTechStack: profile?.target_tech_stack || [],
      skills: remoteSkills.map((s) => ({
        skillName: s.skillName,
        category: s.category,
        level: s.level,
      })),
      weeklyHours: profile?.weekly_hours ? String(profile.weekly_hours) : '',
      targetTimeline: profile?.target_timeline || '',
      learningPreferences: profile?.learning_preferences || [],
    };

    const saved = localStorage.getItem(draftKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<OnboardingDraft>;
        return {
          ...baseDraft,
          ...parsed,
          programmingLanguages: Array.isArray(parsed.programmingLanguages)
            ? parsed.programmingLanguages
            : baseDraft.programmingLanguages,
          targetTechStack: Array.isArray(parsed.targetTechStack)
            ? parsed.targetTechStack
            : baseDraft.targetTechStack,
          skills: Array.isArray(parsed.skills) ? parsed.skills : baseDraft.skills,
          learningPreferences: Array.isArray(parsed.learningPreferences)
            ? parsed.learningPreferences
            : baseDraft.learningPreferences,
        };
      } catch {
        // Ignore malformed draft
      }
    }
    return baseDraft;
  });

  const [customLanguage, setCustomLanguage] = useState('');
  const [customTech, setCustomTech] = useState('');
  const [customSkillName, setCustomSkillName] = useState('');
  const [customSkillLevel, setCustomSkillLevel] = useState<Exclude<SkillLevel, 'none'>>('beginner');
  const [showRoleBenchmarks, setShowRoleBenchmarks] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Preserve draft in localStorage on every change
  useEffect(() => {
    localStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draft, draftKey]);

  // Warn user before accidental tab close if unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const updateField = <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => {
    setIsDirty(true);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (
    key: 'programmingLanguages' | 'targetTechStack' | 'learningPreferences',
    item: string
  ) => {
    const current = draft[key];
    const next = current.includes(item)
      ? current.filter((x) => x !== item)
      : [...current, item];
    updateField(key, next);
  };

  const addCustomLanguage = () => {
    const trimmed = customLanguage.trim();
    if (!trimmed) return;
    if (!draft.programmingLanguages.includes(trimmed)) {
      updateField('programmingLanguages', [...draft.programmingLanguages, trimmed]);
    }
    setCustomLanguage('');
  };

  const addCustomTech = () => {
    const trimmed = customTech.trim();
    if (!trimmed) return;
    if (!draft.targetTechStack.includes(trimmed)) {
      updateField('targetTechStack', [...draft.targetTechStack, trimmed]);
    }
    setCustomTech('');
  };

  const upsertDraftSkill = (skillName: string, category: string, level: SkillLevel) => {
    setIsDirty(true);
    setDraft((prev) => {
      const idx = prev.skills.findIndex(
        (s) => s.skillName.toLowerCase() === skillName.toLowerCase()
      );
      if (idx >= 0) {
        const next = [...prev.skills];
        next[idx] = { skillName, category, level };
        return { ...prev, skills: next };
      }
      return { ...prev, skills: [...prev.skills, { skillName, category, level }] };
    });
  };

  const addCustomSkill = () => {
    const trimmed = customSkillName.trim();
    if (!trimmed) return;
    upsertDraftSkill(trimmed, 'Custom', customSkillLevel);
    setCustomSkillName('');
  };

  const removeSkill = (skillName: string) => {
    updateField(
      'skills',
      draft.skills.filter((s) => s.skillName.toLowerCase() !== skillName.toLowerCase())
    );
  };

  const validateStep = (stepNumber: number): string | null => {
    if (stepNumber === 1) {
      if (draft.fullName.trim().length < 2) return 'Please enter your full name.';
      if (!draft.educationLevel) return 'Please select your education level.';
      if (draft.collegeUniversity.trim().length < 2) {
        return 'Please enter your college, university, or institution.';
      }
      if (!draft.academicYear) return 'Please select your academic year.';
    }
    if (stepNumber === 2) {
      if (!draft.careerDomain) return 'Please select a preferred career domain.';
      if (!draft.targetRoleSlug) return 'Please select your target job role.';
      if (draft.targetRoleSlug === 'custom' && draft.customTargetRole.trim().length < 2) {
        return 'Please enter your custom target job role.';
      }
    }
    if (stepNumber === 3) {
      if (draft.programmingLanguages.length === 0) {
        return 'Select or add at least one programming language (or "None yet").';
      }
    }
    if (stepNumber === 4) {
      const hours = Number(draft.weeklyHours);
      if (Number.isNaN(hours) || hours < 1 || hours > 80) {
        return 'Weekly available learning hours must be between 1 and 80.';
      }
      if (!draft.targetTimeline) return 'Please select a target preparation timeline.';
      if (draft.learningPreferences.length === 0) {
        return 'Select at least one learning preference.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(draft.step);
    if (err) {
      notify.error(err);
      return;
    }
    updateField('step', Math.min(4, draft.step + 1));
  };

  const handleBack = () => {
    updateField('step', Math.max(1, draft.step - 1));
  };

  const handleComplete = async () => {
    const err = validateStep(4);
    if (err) {
      notify.error(err);
      return;
    }
    if (!user) {
      notify.error('You must be signed in to save your profile.');
      return;
    }

    setSaving(true);
    const isCustomRole = draft.targetRoleSlug === 'custom';
    const resolvedRoleSlug = isCustomRole ? 'software-engineer' : draft.targetRoleSlug;

    const res = await saveOnboardingProfile(user.uid, {
      fullName: draft.fullName,
      educationLevel: draft.educationLevel,
      collegeUniversity: draft.collegeUniversity,
      academicYear: draft.academicYear,
      careerDomain: draft.careerDomain,
      targetRoleSlug: resolvedRoleSlug,
      customTargetRole: isCustomRole ? draft.customTargetRole : null,
      experienceLevel: draft.experienceLevel,
      programmingLanguages: draft.programmingLanguages,
      targetTechStack: draft.targetTechStack,
      weeklyHours: Number(draft.weeklyHours),
      targetTimeline: draft.targetTimeline,
      learningPreferences: draft.learningPreferences,
      skills: draft.skills,
    });

    setSaving(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    localStorage.removeItem(draftKey);
    setIsDirty(false);
    setTargetRoleSlug(resolvedRoleSlug as SupportedRoleSlug);
    setWeeklyHours(Number(draft.weeklyHours));
    await refreshProfile();
    notify.success('Profile saved! Welcome to your personalized CareerPilot dashboard.');
    navigate('/dashboard', { replace: true });
  };

  const selectedRoleDef = CAREER_ROLES.find((r) => r.slug === draft.targetRoleSlug);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            {profile?.onboarding_completed ? 'Update Your Career Profile' : 'Personalize CareerPilot AI'}
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Tell us about your academic background, target role, and existing skills.
          </p>
        </div>
        <Badge variant="primary" className="tabular-nums self-start sm:self-auto">
          Step {draft.step} of 4
        </Badge>
      </div>

      <Progress value={(draft.step / 4) * 100} ariaLabel="Onboarding step progress" />

      {draft.step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#635BFF]" />
              1. Academic Background
            </CardTitle>
            <CardDescription>Helps us calibrate guidance to your current stage.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ob-fullname">Full Name</Label>
              <Input
                id="ob-fullname"
                value={draft.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Alex Rivera"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ob-edu">Current Education Level</Label>
                <select
                  id="ob-edu"
                  value={draft.educationLevel}
                  onChange={(e) => updateField('educationLevel', e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25"
                >
                  <option value="">Select education level...</option>
                  {EDUCATION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ob-year">Academic Year</Label>
                <select
                  id="ob-year"
                  value={draft.academicYear}
                  onChange={(e) => updateField('academicYear', e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25"
                >
                  <option value="">Select academic year...</option>
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ob-college">College / University</Label>
              <Input
                id="ob-college"
                value={draft.collegeUniversity}
                onChange={(e) => updateField('collegeUniversity', e.target.value)}
                placeholder="State University of Technology"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={handleNext}>Next: Career Direction</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {draft.step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#635BFF]" />
              2. Career Direction &amp; Experience
            </CardTitle>
            <CardDescription>Choose a standard role or specify a custom target.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Preferred Career Domain</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CAREER_DOMAINS.map((domain) => (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => updateField('careerDomain', domain)}
                    className={`rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      draft.careerDomain === domain
                        ? 'border-[#635BFF] bg-[#635BFF]/10 text-[#635BFF]'
                        : 'border-[#E8EAF0] bg-white text-[#18181B] hover:bg-[#F8F9FC]'
                    }`}
                  >
                    {domain}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ob-role">Target Job Role</Label>
              <select
                id="ob-role"
                value={draft.targetRoleSlug}
                onChange={(e) => updateField('targetRoleSlug', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25"
              >
                <option value="" disabled>
                  Select a target role...
                </option>
                {CAREER_ROLES.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.title}
                  </option>
                ))}
                <option value="custom">Other (Enter custom role)</option>
              </select>
            </div>

            {draft.targetRoleSlug === 'custom' && (
              <div className="space-y-1.5">
                <Label htmlFor="ob-custom-role">Custom Target Role</Label>
                <Input
                  id="ob-custom-role"
                  value={draft.customTargetRole}
                  onChange={(e) => updateField('customTargetRole', e.target.value)}
                  placeholder="e.g., Robotics Software Engineer"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Current Experience Level</Label>
              <div className="flex flex-wrap gap-2">
                {(['student', 'beginner', 'intermediate'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateField('experienceLevel', lvl)}
                    className={`rounded-lg border px-3.5 py-2 text-sm font-medium capitalize transition-colors ${
                      draft.experienceLevel === lvl
                        ? 'border-[#635BFF] bg-[#635BFF] text-white'
                        : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={handleBack}>
                Back
              </Button>
              <Button onClick={handleNext}>Next: Technical Skills</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {draft.step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-[#635BFF]" />
              3. Languages &amp; Existing Technical Skills
            </CardTitle>
            <CardDescription>
              Select what you already know or add custom languages and skills.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Programming Languages Known</Label>
              <div className="flex flex-wrap gap-2">
                {[...COMMON_LANGUAGES, ...draft.programmingLanguages.filter((l) => !COMMON_LANGUAGES.includes(l)), 'None yet'].map(
                  (lang) => {
                    const active = draft.programmingLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleArrayItem('programmingLanguages', lang)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#635BFF] bg-[#635BFF] text-white'
                            : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  }
                )}
              </div>
              <div className="flex gap-2 pt-1">
                <Input
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  placeholder="Add custom language (e.g., Kotlin)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomLanguage();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addCustomLanguage}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Target Tech Stack to Master</Label>
              <p className="text-xs text-[#71717A]">
                Choose or add the exact frameworks, databases, and tools you want your roadmap,
                assessments, and projects tailored to.
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  ...COMMON_TECH_STACK,
                  ...(draft.targetTechStack ?? []).filter((t) => !COMMON_TECH_STACK.includes(t)),
                ].map((tech) => {
                  const active = (draft.targetTechStack ?? []).includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      onClick={() => toggleArrayItem('targetTechStack', tech)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#635BFF] bg-[#635BFF] text-white'
                          : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                      }`}
                    >
                      {tech}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <Input
                  value={customTech}
                  onChange={(e) => setCustomTech(e.target.value)}
                  placeholder="Add any technology (e.g., Rust, Terraform, GraphQL, Laravel)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomTech();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addCustomTech}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </div>

            {selectedRoleDef && (
              <div className="space-y-2 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Label>Optional Role Benchmarks ({selectedRoleDef.title})</Label>
                    <p className="text-xs text-[#71717A]">
                      Rate only if relevant to your chosen stack—otherwise skip and use your own
                      stack above.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowRoleBenchmarks((v) => !v)}
                  >
                    {showRoleBenchmarks ? 'Hide' : 'Rate Benchmarks'}
                  </Button>
                </div>

                {showRoleBenchmarks && (
                  <div className="space-y-2 pt-2">
                    {selectedRoleDef.competencies.map((comp) => {
                      const current =
                        draft.skills.find(
                          (s) => s.skillName.toLowerCase() === comp.skillName.toLowerCase()
                        )?.level ?? 'none';
                      return (
                        <div
                          key={comp.skillName}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-[#E8EAF0] bg-white p-3 sm:flex-row sm:items-center"
                        >
                          <span className="text-sm font-medium text-[#18181B]">
                            {comp.skillName}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(['none', ...SKILL_LEVELS] as SkillLevel[]).map((lvl) => (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => upsertDraftSkill(comp.skillName, comp.category, lvl)}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                                  current === lvl
                                    ? 'border-[#635BFF] bg-[#635BFF] text-white'
                                    : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                                }`}
                              >
                                {lvl}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label>Add Custom Technical Skill</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={customSkillName}
                  onChange={(e) => setCustomSkillName(e.target.value)}
                  placeholder="e.g., Docker, GraphQL, PyTorch"
                />
                <select
                  value={customSkillLevel}
                  onChange={(e) =>
                    setCustomSkillLevel(e.target.value as Exclude<SkillLevel, 'none'>)
                  }
                  aria-label="Custom skill level"
                  className="h-10 rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B]"
                >
                  {SKILL_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <Button type="button" variant="secondary" onClick={addCustomSkill}>
                  <Plus className="h-4 w-4" /> Add Skill
                </Button>
              </div>

              {draft.skills.filter((s) => s.category === 'Custom').length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {draft.skills
                    .filter((s) => s.category === 'Custom')
                    .map((s) => (
                      <Badge key={s.skillName} variant="primary" className="gap-1.5">
                        {s.skillName} ({s.level})
                        <button
                          type="button"
                          aria-label={`Remove ${s.skillName}`}
                          onClick={() => removeSkill(s.skillName)}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                </div>
              )}
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={handleBack}>
                Back
              </Button>
              <Button onClick={handleNext}>Next: Study Preferences</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {draft.step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#635BFF]" />
              4. Weekly Schedule &amp; Learning Preferences
            </CardTitle>
            <CardDescription>
              Final step—we will tailor your roadmap pacing and recommended resources.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ob-hours">Weekly Available Learning Hours (1–80)</Label>
                <Input
                  id="ob-hours"
                  type="number"
                  min={1}
                  max={80}
                  value={draft.weeklyHours}
                  onChange={(e) => updateField('weeklyHours', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ob-timeline">Target Preparation Timeline</Label>
                <select
                  id="ob-timeline"
                  value={draft.targetTimeline}
                  onChange={(e) => updateField('targetTimeline', e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/25"
                >
                  {TIMELINES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Learning Preferences</Label>
              <div className="flex flex-wrap gap-2">
                {LEARNING_PREFERENCES.map((pref) => {
                  const active = draft.learningPreferences.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => toggleArrayItem('learningPreferences', pref)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#635BFF] bg-[#635BFF] text-white'
                          : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={handleBack}>
                Back
              </Button>
              <Button onClick={handleComplete} isLoading={saving}>
                <CheckCircle2 className="h-4 w-4" /> Complete Setup &amp; Open Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
