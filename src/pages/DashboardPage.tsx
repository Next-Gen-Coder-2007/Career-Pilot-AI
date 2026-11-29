import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  FolderGit2,
  Map,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import {
  AnimatedNumber,
  StaggerContainer,
  StaggerItem,
} from '@/components/ui/motion-primitives';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  fetchDashboardSnapshot,
  logStudyHours,
  type DashboardSnapshot,
} from '@/services/readiness.service';
import type { StudyActivityType } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SkillGapChart } from '@/components/charts/SkillGapChart';
import { AssessmentTrendChart } from '@/components/charts/AssessmentTrendChart';
import { CareerJourneyStepper } from '@/components/features/dashboard/CareerJourneyStepper';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { role, readiness, skillGaps, skills, weeklyHours } = useCareerPilot();

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);

  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [hoursInput, setHoursInput] = useState('1.5');
  const [activityType, setActivityType] = useState<StudyActivityType>('milestone');
  const [logNote, setLogNote] = useState('');
  const [logging, setLogging] = useState(false);

  const loadSnapshot = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const res = await fetchDashboardSnapshot(user.uid, role.slug);
    setLoading(false);
    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }
    setSnapshot(res.data);
  }, [user, role.slug]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const handleLogStudy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = Number(hoursInput);
    if (Number.isNaN(parsed) || parsed <= 0 || parsed > 24) {
      notify.error('Enter study hours between 0.5 and 24.');
      return;
    }
    setLogging(true);
    const res = await logStudyHours(user.uid, parsed, activityType, logNote);
    setLogging(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    setLogDialogOpen(false);
    setLogNote('');
    notify.success(`Logged ${parsed} hrs of ${activityType} study`);
    await loadSnapshot();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      </div>
    );
  }

  const milestones = snapshot?.milestones ?? [];
  const projects = snapshot?.projects ?? [];
  const completedMilestones = milestones.filter((m) => m.status === 'completed').length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;
  const activeProjects = projects.filter((p) => p.status === 'in_progress');
  const upcomingMilestones = milestones.filter((m) => m.status !== 'completed').slice(0, 3);
  const weeklyLogged = snapshot?.weeklyHoursLogged ?? 0;

  const strongestSkills = skills
    .filter((s) => s.source === 'demonstrated' && (s.level === 'intermediate' || s.level === 'advanced'))
    .slice(0, 4);

  const priorityGaps = skillGaps
    .filter((g) => g.gapSeverity === 'critical' || g.gapSeverity === 'moderate')
    .slice(0, 4);

  // Derive Today's Recommended Action strictly from persisted state
  const nextAction = (() => {
    if ((snapshot?.completedAssessmentsCount ?? 0) === 0) {
      return {
        title: 'Take your Adaptive Skill Assessment',
        description:
          'Verify your actual technical proficiency so we can pinpoint real gaps and personalize your plan.',
        cta: 'Start Assessment',
        to: '/assessment',
      };
    }
    if (milestones.length === 0) {
      return {
        title: 'Generate your Personalized Learning Roadmap',
        description: `Turn your ${role.title} skill gaps into an achievable ${weeklyHours} hr/week plan.`,
        cta: 'Create Roadmap',
        to: '/roadmap',
      };
    }
    if (upcomingMilestones[0]) {
      return {
        title: `Continue milestone: ${upcomingMilestones[0].title}`,
        description: `${upcomingMilestones[0].weekLabel ?? 'Next step'} · Targets ${upcomingMilestones[0].targetSkill}`,
        cta: 'Open Roadmap',
        to: '/roadmap',
      };
    }
    if (activeProjects[0]) {
      return {
        title: `Advance portfolio build: ${activeProjects[0].title}`,
        description: 'Complete deliverables to verify your target competencies.',
        cta: 'Open Projects',
        to: '/projects',
      };
    }
    return {
      title: 'Retake Assessment to verify new skills',
      description: 'Benchmark your updated knowledge after completing roadmap milestones.',
      cta: 'Update Assessment',
      to: '/assessment',
    };
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Career Readiness Dashboard
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Target: <span className="font-medium text-[#18181B]">{role.title}</span> ·{' '}
            <span className="tabular-nums font-medium text-[#18181B]">{weeklyHours} hrs/week</span>{' '}
            goal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setLogDialogOpen(true)}>
            <Plus className="h-4 w-4" /> Log Study Hours
          </Button>
          <Button size="sm" onClick={() => navigate('/assessment')}>
            <Target className="h-4 w-4" /> Skill Assessment
          </Button>
        </div>
      </div>

      {/* Signature Connected Career Journey */}
      <CareerJourneyStepper
        hasProfile={Boolean(profile?.onboarding_completed)}
        completedAssessments={snapshot?.completedAssessmentsCount ?? 0}
        hasSkillGaps={skillGaps.length > 0}
        hasRoadmap={milestones.length > 0}
        completedProjects={completedProjects}
        readinessScore={readiness.overallScore}
      />

      {/* Three Core Questions: Where am I now? / How far am I? / What should I do next? */}
      <StaggerContainer className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. Where am I now? */}
        <StaggerItem>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardDescription>Where am I now?</CardDescription>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-[#18181B]">
                  <AnimatedNumber value={readiness.overallScore} suffix="% Readiness" />
                </span>
                <Badge variant={readiness.overallScore >= 70 ? 'success' : 'primary'}>
                  {readiness.metCompetencies}/{readiness.totalCompetencies} verified
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Progress value={readiness.overallScore} ariaLabel="Career readiness score" />
              <p className="text-[11px] leading-relaxed text-[#71717A]">
                Derived from verified skills, assessments, and completed builds. Does not guarantee
                employability or represent an employer-certified credential.
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* 2. How far am I from my target? */}
        <StaggerItem>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardDescription>How far am I from my target?</CardDescription>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-[#18181B]">
                  <AnimatedNumber value={priorityGaps.length} suffix=" Priority Gaps" />
                </span>
                <Badge variant="default" className="tabular-nums">
                  {weeklyLogged}/{weeklyHours} hrs this week
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[#71717A]">
              <div className="flex justify-between">
                <span>Roadmap Tasks</span>
                <span className="tabular-nums font-medium text-[#18181B]">
                  {snapshot?.completedTasksCount ?? 0}/{snapshot?.totalTasksCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Milestones Completed</span>
                <span className="tabular-nums font-medium text-[#18181B]">
                  {completedMilestones}/{milestones.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Projects Completed</span>
                <span className="tabular-nums font-medium text-[#18181B]">
                  {completedProjects}/{projects.length}
                </span>
              </div>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* 3. What should I do next? */}
        <StaggerItem>
          <Card className="ai-insight-surface h-full border-[#635BFF]/30">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 font-medium text-[#635BFF]">
                <Sparkles className="h-3.5 w-3.5" /> Today&apos;s Recommended Action
              </CardDescription>
              <CardTitle className="text-[15px]">{nextAction.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-[#71717A]">{nextAction.description}</p>
              <Button size="sm" onClick={() => navigate(nextAction.to)}>
                {nextAction.cta} <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerContainer>

      {/* Visualizations */}
      {skills.length === 0 && (snapshot?.completedAssessmentsCount ?? 0) === 0 ? (
        <EmptyState
          icon={Target}
          title="Complete your initial assessment to unlock skill analytics"
          description="Once you record or verify skills, your Skill Gap chart, Assessment Progression, and priority gaps will appear here."
          actionLabel="Start Skill Assessment"
          onAction={() => navigate('/assessment')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkillGapChart skillGaps={skillGaps} roleTitle={role.title} />
          <AssessmentTrendChart
            history={snapshot?.assessmentHistory ?? []}
            onStartAssessment={() => navigate('/assessment')}
          />
        </div>
      )}

      {/* Strongest Skills, Priority Gaps, Upcoming Milestones & Active Projects */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Strongest Skills &amp; Priority Gaps</CardTitle>
            <CardDescription>Verified strengths vs. competencies needing focus</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Verified Strengths
              </p>
              {strongestSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {strongestSkills.map((s) => (
                    <Badge key={s.skillId} variant="success">
                      {s.skillName} ({s.level})
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#71717A]">
                  No demonstrated skills verified yet. Complete an assessment or project.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Highest-Priority Gaps
              </p>
              {priorityGaps.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {priorityGaps.map((g) => (
                    <Badge
                      key={g.skillName}
                      variant={g.gapSeverity === 'critical' ? 'error' : 'warning'}
                    >
                      {g.skillName} ({g.gapSeverity})
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#71717A]">
                  No critical or moderate gaps detected for {role.title}.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Milestones &amp; Active Projects</CardTitle>
            <CardDescription>Your active execution queue</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Upcoming Milestones
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/roadmap')}
                  className="text-xs font-medium text-[#635BFF] hover:text-[#5145E5]"
                >
                  View all
                </button>
              </div>
              {upcomingMilestones.length > 0 ? (
                <div className="space-y-1.5">
                  {upcomingMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#18181B]">
                        <Map className="h-3.5 w-3.5 text-[#635BFF]" />
                        {m.title}
                      </span>
                      <span className="tabular-nums text-[#71717A]">
                        <Clock className="mr-1 inline h-3 w-3" />
                        {m.estimatedHours}h
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#71717A]">
                  No active roadmap milestones yet. Generate a roadmap to begin.
                </p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Active Projects
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/projects')}
                  className="text-xs font-medium text-[#635BFF] hover:text-[#5145E5]"
                >
                  View all
                </button>
              </div>
              {activeProjects.length > 0 ? (
                <div className="space-y-1.5">
                  {activeProjects.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#18181B]">
                        <FolderGit2 className="h-3.5 w-3.5 text-[#635BFF]" />
                        {p.title}
                      </span>
                      <Badge variant="primary" className="capitalize">
                        {p.difficulty}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#71717A]">
                  No projects in progress yet. Start a build on the Projects page.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Log Study Hours Modal */}
      <Dialog
        open={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        title="Log Study Session"
        description="Record real learning hours to track your weekly commitment."
      >
        <form onSubmit={handleLogStudy} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="log-hours">Hours Logged</Label>
              <Input
                id="log-hours"
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-type">Activity Type</Label>
              <select
                id="log-type"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as StudyActivityType)}
                className="flex h-10 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B]"
              >
                <option value="milestone">Roadmap Milestone</option>
                <option value="project">Portfolio Project</option>
                <option value="assessment">Skill Assessment</option>
                <option value="interview">Interview Prep</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="log-note">What did you practice? (optional)</Label>
            <Input
              id="log-note"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="e.g., Built PostgreSQL RLS policies and unit tests"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setLogDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={logging}>
              Save Study Log
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
