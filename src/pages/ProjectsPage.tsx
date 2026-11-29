import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderGit2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  fetchUserProjects,
  generateProjectRecommendations,
  updateProjectStatusAndVerifySkills,
} from '@/services/project.service';
import type { ProjectDifficulty, ProjectStatus } from '@/types/database';
import type { ProjectRecommendationDTO } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';

export function ProjectsPage() {
  const { user, refreshProfile } = useAuth();
  const { role } = useCareerPilot();

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [projects, setProjects] = useState<ProjectRecommendationDTO[]>([]);
  const [filter, setFilter] = useState<'all' | ProjectDifficulty>('all');
  const [expandedPlans, setExpandedPlans] = useState<Record<string, boolean>>({});

  const [completingProject, setCompletingProject] = useState<ProjectRecommendationDTO | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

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

  const handleGenerate = async (forceRegenerate = false) => {
    setGenerating(true);
    const res = await generateProjectRecommendations(role.slug, forceRegenerate);
    setGenerating(false);

    if (!res.success || !res.data) {
      notify.error(res.error?.message ?? 'Unable to generate project recommendations.');
      return;
    }

    setProjects(res.data.projects);
    notify.success(
      forceRegenerate
        ? 'Project recommendations refreshed'
        : 'Personalized portfolio projects generated'
    );
  };

  const handleStatusChange = async (
    project: ProjectRecommendationDTO,
    nextStatus: ProjectStatus,
    submittedRepoUrl?: string
  ) => {
    if (!user) return;
    setSavingStatus(true);
    const res = await updateProjectStatusAndVerifySkills(
      project,
      user.uid,
      nextStatus,
      submittedRepoUrl
    );
    setSavingStatus(false);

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
              ...(submittedRepoUrl !== undefined ? { repoUrl: submittedRepoUrl } : {}),
            }
          : p
      )
    );

    if (nextStatus === 'completed') {
      await refreshProfile();
      notify.success('Project completed! Covered skills verified in your career profile.');
    } else {
      notify.success(`Project moved to ${nextStatus.replace('_', ' ')}`);
    }
  };

  const visibleProjects =
    filter === 'all' ? projects : projects.filter((p) => p.difficulty === filter);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
          <div className="flex items-center gap-1 rounded-lg border border-[#E8EAF0] bg-white p-1">
            {(['all', 'starter', 'intermediate', 'capstone'] as const).map((tier) => (
              <Button
                key={tier}
                size="sm"
                variant={filter === tier ? 'primary' : 'ghost'}
                className="h-7 px-3 text-xs capitalize"
                onClick={() => setFilter(tier)}
              >
                {tier}
              </Button>
            ))}
          </div>

          {projects.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              isLoading={generating}
              onClick={() => handleGenerate(true)}
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
          )}
        </div>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Generate tailored portfolio projects"
          description="Receive 3–5 progressive engineering projects aligned with your skill gaps—never generic CRUD or weather apps."
          actionLabel={generating ? 'Generating...' : 'Recommend Projects'}
          onAction={() => handleGenerate(false)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleProjects.map((project) => {
            const isExpanded = Boolean(expandedPlans[project.id]);
            return (
              <Card key={project.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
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
                  {project.whyRelevant && (
                    <p className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3 text-xs text-[#71717A]">
                      <strong className="text-[#18181B]">Why this matters: </strong>
                      {project.whyRelevant}
                    </p>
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

                  {isExpanded && (
                    <div className="space-y-3 border-t border-[#E8EAF0] pt-3 text-[13px]">
                      {project.coreFeatures && project.coreFeatures.length > 0 && (
                        <div>
                          <p className="font-semibold text-[#18181B]">Core Features</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-[#71717A]">
                            {project.coreFeatures.map((f) => (
                              <li key={f}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {project.advancedFeatures && project.advancedFeatures.length > 0 && (
                        <div>
                          <p className="font-semibold text-[#18181B]">Advanced Stretch Features</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-[#71717A]">
                            {project.advancedFeatures.map((f) => (
                              <li key={f}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div>
                        <p className="font-semibold text-[#18181B]">Evaluation Criteria</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#71717A]">
                          {project.evaluationCriteria.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      </div>

                      {project.expectedOutcome && (
                        <p className="rounded-lg border border-[#16A34A]/20 bg-[#16A34A]/5 p-3 text-xs text-[#18181B]">
                          <strong className="text-[#16A34A]">Portfolio Outcome: </strong>
                          {project.expectedOutcome}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() =>
                        setExpandedPlans((prev) => ({
                          ...prev,
                          [project.id]: !prev[project.id],
                        }))
                      }
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" /> Hide Plan
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Implementation Plan
                        </>
                      )}
                    </Button>

                    {project.status === 'saved' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={savingStatus}
                        onClick={() => handleStatusChange(project, 'in_progress')}
                      >
                        <FolderGit2 className="h-3.5 w-3.5" /> Start Project
                      </Button>
                    )}

                    {project.status === 'in_progress' && (
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setRepoUrl(project.repoUrl ?? '');
                          setCompletingProject(project);
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Verify
                      </Button>
                    )}

                    {project.status === 'completed' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        disabled={savingStatus}
                        onClick={() => handleStatusChange(project, 'in_progress')}
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(completingProject)}
        onClose={() => setCompletingProject(null)}
        title="Complete Portfolio Project"
        description="Marking this project complete upgrades its covered skills to Demonstrated in your CareerPilot profile."
      >
        {completingProject && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="project-repo-url">Repository or Deliverable URL (optional)</Label>
              <Input
                id="project-repo-url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/username/project"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCompletingProject(null)}>
                Cancel
              </Button>
              <Button
                isLoading={savingStatus}
                onClick={async () => {
                  const target = completingProject;
                  setCompletingProject(null);
                  await handleStatusChange(target, 'completed', repoUrl);
                }}
              >
                Mark Complete &amp; Verify Skills
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
