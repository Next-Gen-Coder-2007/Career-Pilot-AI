import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Compass,
  RefreshCw,
  Sparkles,
  Square,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  applyTaskToggleToMilestones,
  fetchActiveRoadmap,
  generatePersonalizedRoadmap,
  persistRoadmapMilestones,
} from '@/services/roadmap.service';
import type { RoadmapMilestoneDTO } from '@/types/api';
import type { MilestoneStatus } from '@/types/database';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';

export function RoadmapPage() {
  const { user } = useAuth();
  const { role, weeklyHours } = useCareerPilot();

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [roadmapId, setRoadmapId] = useState<string | null>(null);
  const [milestones, setMilestones] = useState<RoadmapMilestoneDTO[]>([]);
  const [totalWeeks, setTotalWeeks] = useState<number>(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);

    fetchActiveRoadmap(user.uid, role.slug).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      if (res.data) {
        setRoadmapId(res.data.roadmapId);
        setMilestones(res.data.milestones);
        setTotalWeeks(res.data.totalEstimatedWeeks);
        const firstActive =
          res.data.milestones.find((m) => m.status !== 'completed') ??
          res.data.milestones[0];
        if (firstActive) {
          setExpandedIds({ [firstActive.id]: true });
        }
      } else {
        setRoadmapId(null);
        setMilestones([]);
        setTotalWeeks(0);
      }
    });

    return () => {
      active = false;
    };
  }, [user, role.slug]);

  const handleGenerate = async (forceRegenerate = false) => {
    if (generating) return;
    setGenerating(true);
    try {
      const res = await generatePersonalizedRoadmap(role.slug, weeklyHours, forceRegenerate);

      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Unable to generate roadmap.');
        return;
      }

      setRoadmapId(res.data.roadmapId);
      setMilestones(res.data.milestones);
      setTotalWeeks(res.data.totalEstimatedWeeks);
      if (res.data.milestones[0]) {
        setExpandedIds({ [res.data.milestones[0].id]: true });
      }
      notify.success(forceRegenerate ? 'Roadmap regenerated for your goals' : 'Personalized roadmap ready');
    } catch {
      notify.error('Unable to generate roadmap. Please retry.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleTask = async (milestone: RoadmapMilestoneDTO, taskId: string) => {
    if (!user || !roadmapId || !milestone.tasks) return;
    const { nextMilestones } = applyTaskToggleToMilestones(
      milestones,
      milestone.id,
      taskId
    );
    setMilestones(nextMilestones);

    const res = await persistRoadmapMilestones(roadmapId, user.uid, nextMilestones);
    if (!res.success && res.error) {
      notify.error(res.error.message);
    }
  };

  const handleToggleMilestoneStatus = async (
    milestone: RoadmapMilestoneDTO,
    nextStatus: MilestoneStatus
  ) => {
    if (!user || !roadmapId) return;
    const nextMilestones = milestones.map((m) =>
      m.id === milestone.id ? { ...m, status: nextStatus } : m
    );
    setMilestones(nextMilestones);
    const res = await persistRoadmapMilestones(roadmapId, user.uid, nextMilestones);
    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }
    if (nextStatus === 'completed') {
      notify.success(`Completed: ${milestone.title}`);
    }
  };

  const phases = useMemo(() => {
    const map = new Map<string, RoadmapMilestoneDTO[]>();
    for (const m of milestones) {
      const phase = m.phaseName || 'Learning Path';
      const list = map.get(phase) ?? [];
      list.push(m);
      map.set(phase, list);
    }
    return Array.from(map.entries());
  }, [milestones]);

  const totalHours = milestones.reduce((acc, m) => acc + m.estimatedHours, 0);
  const remainingHours = milestones
    .filter((m) => m.status !== 'completed')
    .reduce((acc, m) => acc + m.estimatedHours, 0);
  const completedCount = milestones.filter((m) => m.status === 'completed').length;
  const completionPct = milestones.length
    ? Math.round((completedCount / milestones.length) * 100)
    : 0;
  const currentFocus =
    milestones.find((m) => m.status === 'in_progress') ??
    milestones.find((m) => m.status === 'not_started') ??
    null;

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#15162B]">
            {role.title} Learning Roadmap
          </h2>
          <p className="mt-1 text-sm text-[#646881]">
            {milestones.length > 0 ? (
              <>
                <span className="tabular-nums font-medium text-[#15162B]">{totalHours} hrs</span> total ·{' '}
                <span className="tabular-nums font-medium text-[#15162B]">{remainingHours} hrs</span> remaining ·{' '}
                <span className="tabular-nums font-medium text-[#15162B]">~{totalWeeks} weeks</span> at{' '}
                {weeklyHours} hrs/week
              </>
            ) : (
              `Structured curriculum calibrated to ${weeklyHours} hrs/week.`
            )}
          </p>
        </div>

        {milestones.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            isLoading={generating}
            onClick={() => handleGenerate(true)}
          >
            <RefreshCw className="h-4 w-4" /> Regenerate Roadmap
          </Button>
        )}
      </div>

      {milestones.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Completion"
            value={completionPct}
            suffix="%"
            pill={`${completedCount}/${milestones.length}`}
            tone="indigo"
            icon={CheckCircle2}
          />
          <StatCard
            label="Total Study Hours"
            value={totalHours}
            suffix="h"
            tone="cyan"
            icon={Clock}
          />
          <StatCard
            label="Hours Remaining"
            value={remainingHours}
            suffix="h"
            tone="amber"
            icon={Compass}
          />
          <StatCard
            label="Estimated Timeline"
            value={totalWeeks}
            suffix=" wks"
            pill={`${weeklyHours}h/wk`}
            tone="emerald"
            icon={BookOpen}
          />
        </div>
      )}

      {milestones.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Generate your personalized learning roadmap"
          description="We will synthesize your target role, skill gaps, weekly study hours, and learning preferences into a realistic, phase-by-phase curriculum."
          actionLabel={generating ? 'Generating...' : 'Generate Roadmap'}
          onAction={() => handleGenerate(false)}
        />
      ) : (
        <>
          {/* Progress + Current Focus */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <Card className="md:col-span-5">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#18181B]">Overall Completion</span>
                  <span className="tabular-nums font-semibold text-[#635BFF]">
                    {completionPct}%
                  </span>
                </div>
                <Progress
                  className="mt-3"
                  value={completionPct}
                  ariaLabel="Overall roadmap completion"
                />
                <p className="mt-2.5 text-xs text-[#71717A]">
                  {completedCount} of {milestones.length} milestones completed
                </p>
              </CardContent>
            </Card>

            <Card className="md:col-span-7">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#635BFF]">
                    <Compass className="h-3.5 w-3.5" />
                    <span>Current Learning Focus</span>
                  </div>
                  <p className="mt-1 truncate text-[15px] font-semibold text-[#18181B]">
                    {currentFocus ? currentFocus.title : 'All milestones completed!'}
                  </p>
                  {currentFocus && (
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {currentFocus.weekLabel} · {currentFocus.targetSkill}
                    </p>
                  )}
                </div>
                {currentFocus && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setExpandedIds((prev) => ({ ...prev, [currentFocus.id]: true }));
                    }}
                  >
                    Resume Journey
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Phase-organized Vertical Timeline */}
          <div className="space-y-8">
            {phases.map(([phaseName, phaseMilestones]) => (
              <section key={phaseName} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-[#71717A]">
                    {phaseName}
                  </h3>
                  <Badge variant="default" className="tabular-nums">
                    {phaseMilestones.filter((m) => m.status === 'completed').length}/
                    {phaseMilestones.length} done
                  </Badge>
                </div>

                <div className="relative space-y-4 pl-6 before:absolute before:bottom-4 before:left-[11px] before:top-4 before:w-px before:bg-[#E8EAF0]">
                  {phaseMilestones.map((milestone) => {
                    const isCompleted = milestone.status === 'completed';
                    const isInProgress = milestone.status === 'in_progress';
                    const isExpanded = Boolean(expandedIds[milestone.id]);
                    const tasks = milestone.tasks ?? [];
                    const doneTasks = tasks.filter((t) => t.completed).length;

                    return (
                      <div key={milestone.id} className="relative">
                        <div
                          className={`absolute -left-6 top-5 flex h-6 w-6 items-center justify-center rounded-full border bg-white ${
                            isCompleted
                              ? 'border-[#16A34A] text-[#16A34A]'
                              : isInProgress
                                ? 'border-[#635BFF] text-[#635BFF]'
                                : 'border-[#E8EAF0] text-[#71717A]'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" />
                          )}
                        </div>

                        <Card className={isCompleted ? 'bg-[#F8F9FC]/60' : 'bg-white'}>
                          <CardContent className="p-5">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {milestone.weekLabel && (
                                    <Badge variant="default">{milestone.weekLabel}</Badge>
                                  )}
                                  <Badge variant="primary">{milestone.targetSkill}</Badge>
                                  <Badge
                                    variant={
                                      isCompleted
                                        ? 'success'
                                        : isInProgress
                                          ? 'warning'
                                          : 'default'
                                    }
                                    className="capitalize"
                                  >
                                    {milestone.status.replace('_', ' ')}
                                  </Badge>
                                </div>
                                <h4 className="text-[15px] font-semibold text-[#18181B]">
                                  {milestone.title}
                                </h4>
                                <p className="text-[13px] text-[#71717A]">{milestone.description}</p>
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                <span className="inline-flex items-center gap-1 text-xs text-[#71717A] tabular-nums">
                                  <Clock className="h-3.5 w-3.5" />
                                  {milestone.estimatedHours} hrs
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(milestone.id)}
                                  aria-expanded={isExpanded}
                                  aria-label={isExpanded ? 'Collapse milestone' : 'Expand milestone'}
                                  className="rounded-lg border border-[#E8EAF0] p-1.5 text-[#71717A] hover:bg-[#F8F9FC] hover:text-[#18181B]"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="mt-4 space-y-4 border-t border-[#E8EAF0] pt-4 text-[13px]">
                                {milestone.learningObjectives &&
                                  milestone.learningObjectives.length > 0 && (
                                    <div>
                                      <p className="font-semibold text-[#18181B]">
                                        Learning Objectives
                                      </p>
                                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#71717A]">
                                        {milestone.learningObjectives.map((obj) => (
                                          <li key={obj}>{obj}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                {tasks.length > 0 && (
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <p className="font-semibold text-[#18181B]">
                                        Learning Tasks
                                      </p>
                                      <span className="tabular-nums text-xs text-[#71717A]">
                                        {doneTasks}/{tasks.length} completed
                                      </span>
                                    </div>
                                    <div className="mt-2 space-y-1.5">
                                      {tasks.map((task) => (
                                        <button
                                          key={task.id}
                                          type="button"
                                          onClick={() => handleToggleTask(milestone, task.id)}
                                          className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-3 py-2 text-left transition-colors hover:bg-white"
                                        >
                                          <span className="flex items-center gap-2.5">
                                            {task.completed ? (
                                              <CheckSquare className="h-4 w-4 shrink-0 text-[#16A34A]" />
                                            ) : (
                                              <Square className="h-4 w-4 shrink-0 text-[#71717A]" />
                                            )}
                                            <span
                                              className={
                                                task.completed
                                                  ? 'text-[#71717A] line-through'
                                                  : 'text-[#18181B]'
                                              }
                                            >
                                              {task.title}
                                            </span>
                                          </span>
                                          <Badge variant="default" className="capitalize">
                                            {task.type}
                                          </Badge>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {milestone.practicalExercises &&
                                  milestone.practicalExercises.length > 0 && (
                                    <div>
                                      <p className="font-semibold text-[#18181B]">
                                        Practical Exercises
                                      </p>
                                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#71717A]">
                                        {milestone.practicalExercises.map((ex) => (
                                          <li key={ex}>{ex}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                {(milestone.completionCriteria || milestone.expectedOutcome) && (
                                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3 sm:grid-cols-2">
                                    {milestone.completionCriteria && (
                                      <div>
                                        <p className="text-xs font-semibold text-[#18181B]">
                                          Completion Criteria
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#71717A]">
                                          {milestone.completionCriteria}
                                        </p>
                                      </div>
                                    )}
                                    {milestone.expectedOutcome && (
                                      <div>
                                        <p className="text-xs font-semibold text-[#18181B]">
                                          Expected Outcome
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#71717A]">
                                          {milestone.expectedOutcome}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
                                  <div className="flex flex-wrap gap-2">
                                    {milestone.resources.map((res) => (
                                      <span
                                        key={res.title}
                                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E8EAF0] bg-white px-2.5 py-1 text-xs text-[#18181B]"
                                      >
                                        <BookOpen className="h-3 w-3 text-[#71717A]" />
                                        {res.title}
                                      </span>
                                    ))}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {!isInProgress && !isCompleted && (
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() =>
                                          handleToggleMilestoneStatus(milestone, 'in_progress')
                                        }
                                      >
                                        Start
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant={isCompleted ? 'secondary' : 'primary'}
                                      onClick={() =>
                                        handleToggleMilestoneStatus(
                                          milestone,
                                          isCompleted ? 'not_started' : 'completed'
                                        )
                                      }
                                    >
                                      {isCompleted ? 'Reopen' : 'Mark Complete'}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
