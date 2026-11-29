import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderGit2,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  createCustomProject,
  deleteProject,
  fetchUserProjects,
  generateProjectRecommendations,
  toggleProjectChecklistItem,
  updateProjectDetails,
  updateProjectStatusAndVerifySkills,
  type CreateCustomProjectInput,
} from '@/services/project.service';
import type { ProjectDifficulty, ProjectStatus } from '@/types/database';
import type { ProjectRecommendationDTO } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ProjectWorkspaceModal } from '@/components/projects/ProjectWorkspaceModal';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';

function getChecklistStats(project: ProjectRecommendationDTO): {
  total: number;
  completed: number;
  pct: number;
} {
  const coreCount = project.coreFeatures?.length ?? 0;
  const delivCount = project.deliverables.length;
  const advCount = project.advancedFeatures?.length ?? 0;
  const total = coreCount + delivCount + advCount;
  if (total === 0) return { total: 0, completed: 0, pct: 0 };

  const set = new Set(project.completedItems ?? []);
  let completed = 0;
  for (let i = 0; i < coreCount; i++) if (set.has(`core:${i}`)) completed++;
  for (let i = 0; i < delivCount; i++) if (set.has(`deliv:${i}`)) completed++;
  for (let i = 0; i < advCount; i++) if (set.has(`adv:${i}`)) completed++;
  return { total, completed, pct: Math.round((completed / total) * 100) };
}

export function ProjectsPage() {
  const { user, refreshProfile } = useAuth();
  const { role } = useCareerPilot();

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [projects, setProjects] = useState<ProjectRecommendationDTO[]>([]);
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | ProjectDifficulty>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);

    fetchUserProjects(user.uid, role.slug).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      setProjects(res.data ?? []);
    });

    return () => {
      active = false;
    };
  }, [user, role.slug]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const telemetry = useMemo(() => {
    const inProgressCount = projects.filter((p) => p.status === 'in_progress').length;
    const completedProjects = projects.filter((p) => p.status === 'completed');
    const verifiedSkills = new Set<string>();
    for (const p of completedProjects) {
      for (const s of p.targetSkills) verifiedSkills.add(s);
    }
    return {
      total: projects.length,
      inProgress: inProgressCount,
      completed: completedProjects.length,
      verifiedSkillsCount: verifiedSkills.size,
    };
  }, [projects]);

  const visibleProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        return true;
      }),
    [projects, difficultyFilter, statusFilter]
  );

  const handleGenerate = async (forceRegenerate = false) => {
    setGenerating(true);
    const res = await generateProjectRecommendations(role.slug, forceRegenerate);
    setGenerating(false);

    if (!res.success || !res.data) {
      notify.error(res.error?.message ?? 'Unable to generate project recommendations.');
      return;
    }

    if (forceRegenerate && user) {
      const refreshed = await fetchUserProjects(user.uid, role.slug);
      if (refreshed.success && refreshed.data) {
        setProjects(refreshed.data);
      } else {
        setProjects(res.data.projects);
      }
    } else {
      setProjects(res.data.projects);
    }

    notify.success(
      forceRegenerate
        ? 'Project recommendations refreshed'
        : 'Personalized portfolio projects generated'
    );
  };

  const handleToggleChecklistItem = async (
    project: ProjectRecommendationDTO,
    itemKey: string
  ) => {
    if (!user) return;
    const current = new Set(project.completedItems ?? []);
    if (current.has(itemKey)) current.delete(itemKey);
    else current.add(itemKey);
    const nextItems = Array.from(current);

    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, completedItems: nextItems } : p))
    );

    const res = await toggleProjectChecklistItem(project.id, user.uid, nextItems);
    if (!res.success && res.error) {
      notify.error(res.error.message);
    }
  };

  const handleSaveDetails = async (
    project: ProjectRecommendationDTO,
    updates: { repoUrl: string; demoUrl: string; buildNotes: string }
  ) => {
    if (!user) return;
    setSaving(true);
    const res = await updateProjectDetails(project.id, user.uid, updates);
    setSaving(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              repoUrl: updates.repoUrl.trim() || null,
              demoUrl: updates.demoUrl.trim() || null,
              buildNotes: updates.buildNotes,
            }
          : p
      )
    );
    notify.success('Project links and engineering notes saved');
  };

  const handleStatusChange = async (
    project: ProjectRecommendationDTO,
    nextStatus: ProjectStatus,
    submittedRepoUrl?: string,
    submittedDemoUrl?: string,
    submittedNotes?: string
  ) => {
    if (!user) return;
    setSaving(true);
    const res = await updateProjectStatusAndVerifySkills(
      project,
      user.uid,
      nextStatus,
      submittedRepoUrl,
      submittedDemoUrl,
      submittedNotes
    );
    setSaving(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? {
              ...p,
              status: nextStatus,
              ...(submittedRepoUrl !== undefined
                ? { repoUrl: submittedRepoUrl.trim() || null }
                : {}),
              ...(submittedDemoUrl !== undefined
                ? { demoUrl: submittedDemoUrl.trim() || null }
                : {}),
              ...(submittedNotes !== undefined ? { buildNotes: submittedNotes } : {}),
            }
          : p
      )
    );

    if (nextStatus === 'completed') {
      await refreshProfile();
      notify.success('Project completed! Covered skills verified in your career profile.');
      setActiveProjectId(null);
    } else {
      notify.success(`Project moved to ${nextStatus.replace('_', ' ')}`);
    }
  };

  const handleCreateCustom = async (input: CreateCustomProjectInput) => {
    if (!user) return;
    setSaving(true);
    const res = await createCustomProject(user.uid, role.slug, input);
    setSaving(false);

    if (!res.success || !res.data) {
      notify.error(res.error?.message ?? 'Failed to add project.');
      return;
    }

    setProjects((prev) => [res.data!, ...prev]);
    setCreateOpen(false);
    notify.success('Custom project added to your portfolio');
  };

  const handleDeleteProject = async (project: ProjectRecommendationDTO) => {
    if (!user) return;
    setSaving(true);
    const res = await deleteProject(project.id, user.uid);
    setSaving(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    setActiveProjectId(null);
    notify.success('Project removed from portfolio');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Portfolio Projects
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Engineering builds calibrated to close skill gaps for{' '}
            <span className="font-medium text-[#18181B]">{role.title}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Add Custom Project
          </Button>
          {projects.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              isLoading={generating}
              onClick={() => handleGenerate(true)}
            >
              <RefreshCw className="h-4 w-4" /> Refresh AI Picks
            </Button>
          )}
        </div>
      </div>

      {/* Telemetry Strip */}
      {projects.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#71717A]">Portfolio Builds</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-[#18181B]">
                {telemetry.total}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#71717A]">In Progress</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-[#635BFF]">
                {telemetry.inProgress}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#71717A]">Completed</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-[#16A34A]">
                {telemetry.completed}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#71717A]">Skills Verified</p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-[#18181B]">
                {telemetry.verifiedSkillsCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter Bar */}
      {projects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E8EAF0] bg-white p-1">
            {(['all', 'saved', 'in_progress', 'completed'] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'primary' : 'ghost'}
                className="h-7 px-3 text-xs capitalize"
                onClick={() => setStatusFilter(st)}
              >
                {st.replace('_', ' ')}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E8EAF0] bg-white p-1">
            {(['all', 'starter', 'intermediate', 'capstone'] as const).map((tier) => (
              <Button
                key={tier}
                size="sm"
                variant={difficultyFilter === tier ? 'primary' : 'ghost'}
                className="h-7 px-3 text-xs capitalize"
                onClick={() => setDifficultyFilter(tier)}
              >
                {tier}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      {projects.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Generate tailored portfolio projects"
          description="Receive 3–5 progressive engineering projects aligned with your skill gaps—or add your own custom build."
          actionLabel={generating ? 'Generating...' : 'Recommend Projects'}
          onAction={() => handleGenerate(false)}
        />
      ) : visibleProjects.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-[#71717A]">
            No projects match the selected filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleProjects.map((project) => {
            const checklist = getChecklistStats(project);

            return (
              <Card key={project.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          project.difficulty === 'capstone'
                            ? 'primary'
                            : project.difficulty === 'intermediate'
                              ? 'warning'
                              : 'default'
                        }
                        className="capitalize"
                      >
                        {project.difficulty}
                      </Badge>
                      {project.isCustom && <Badge variant="default">Custom</Badge>}
                      {project.estimatedHours && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#71717A] tabular-nums">
                          <Clock className="h-3.5 w-3.5" />~{project.estimatedHours} hrs
                        </span>
                      )}
                    </div>

                    <Badge
                      variant={
                        project.status === 'completed'
                          ? 'success'
                          : project.status === 'in_progress'
                            ? 'primary'
                            : 'default'
                      }
                      className="capitalize"
                    >
                      {project.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <CardTitle className="mt-2 text-base">{project.title}</CardTitle>
                  <CardDescription>{project.problemStatement}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  {checklist.total > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#71717A]">Build Checklist</span>
                        <span className="tabular-nums font-medium text-[#18181B]">
                          {checklist.completed}/{checklist.total} ({checklist.pct}%)
                        </span>
                      </div>
                      <Progress
                        value={checklist.pct}
                        ariaLabel={`${project.title} checklist progress`}
                      />
                    </div>
                  )}

                  {project.techStack && project.techStack.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[#71717A]">Tech Stack</p>
                      <div className="flex flex-wrap gap-1.5">
                        {project.techStack.map((tech) => (
                          <Badge key={tech} variant="default">
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#71717A]">
                      Skills Demonstrated
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {project.targetSkills.map((skill) => (
                        <Badge key={skill} variant="primary">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {(project.repoUrl || project.demoUrl) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {project.repoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#E8EAF0] bg-[#F8F9FC] px-2.5 py-1 text-xs font-medium text-[#18181B] hover:border-[#D0D5DD]"
                        >
                          <ExternalLink className="h-3 w-3 text-[#635BFF]" /> GitHub Repo
                        </a>
                      )}
                      {project.demoUrl && (
                        <a
                          href={project.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#E8EAF0] bg-[#F8F9FC] px-2.5 py-1 text-xs font-medium text-[#18181B] hover:border-[#D0D5DD]"
                        >
                          <Globe className="h-3 w-3 text-[#16A34A]" /> Live Demo
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 border-t border-[#E8EAF0] pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setActiveProjectId(project.id)}
                    >
                      <Layers className="h-3.5 w-3.5" /> Open Workspace
                    </Button>

                    {project.status === 'saved' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={saving}
                        onClick={() => handleStatusChange(project, 'in_progress')}
                      >
                        <FolderGit2 className="h-3.5 w-3.5" /> Start Build
                      </Button>
                    )}

                    {project.status === 'in_progress' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => setActiveProjectId(project.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Ship
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectWorkspaceModal
        project={activeProject}
        saving={saving}
        onClose={() => setActiveProjectId(null)}
        onToggleChecklistItem={handleToggleChecklistItem}
        onSaveDetails={handleSaveDetails}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteProject}
      />

      <CreateProjectDialog
        open={createOpen}
        saving={saving}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateCustom}
      />
    </div>
  );
}
