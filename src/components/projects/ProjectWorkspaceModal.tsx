import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderGit2,
  Globe,
  Layers,
  ListChecks,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react';
import type { ProjectRecommendationDTO } from '@/types/api';
import type { ProjectStatus } from '@/types/database';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';

interface ProjectWorkspaceModalProps {
  project: ProjectRecommendationDTO | null;
  saving: boolean;
  onClose: () => void;
  onToggleChecklistItem: (project: ProjectRecommendationDTO, itemKey: string) => void;
  onSaveDetails: (
    project: ProjectRecommendationDTO,
    updates: { repoUrl: string; demoUrl: string; buildNotes: string }
  ) => Promise<void>;
  onStatusChange: (
    project: ProjectRecommendationDTO,
    nextStatus: ProjectStatus,
    repoUrl?: string,
    demoUrl?: string,
    buildNotes?: string
  ) => Promise<void>;
  onDelete: (project: ProjectRecommendationDTO) => Promise<void>;
}

type WorkspaceTab = 'overview' | 'checklist' | 'submission';

export function ProjectWorkspaceModal({
  project,
  saving,
  onClose,
  onToggleChecklistItem,
  onSaveDetails,
  onStatusChange,
  onDelete,
}: ProjectWorkspaceModalProps) {
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [buildNotes, setBuildNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!project) return;
    setTab('overview');
    setRepoUrl(project.repoUrl ?? '');
    setDemoUrl(project.demoUrl ?? '');
    setBuildNotes(project.buildNotes ?? '');
    setConfirmDelete(false);
  }, [project?.id]);

  const checklistSections = useMemo(() => {
    if (!project) return [];
    const sections: Array<{ title: string; prefix: string; items: string[] }> = [];
    if (project.coreFeatures && project.coreFeatures.length > 0) {
      sections.push({ title: 'Core Features', prefix: 'core', items: project.coreFeatures });
    }
    if (project.deliverables.length > 0) {
      sections.push({ title: 'Deliverables', prefix: 'deliv', items: project.deliverables });
    }
    if (project.advancedFeatures && project.advancedFeatures.length > 0) {
      sections.push({
        title: 'Advanced Stretch Features',
        prefix: 'adv',
        items: project.advancedFeatures,
      });
    }
    return sections;
  }, [project]);

  const totalChecklistItems = checklistSections.reduce((sum, s) => sum + s.items.length, 0);
  const completedSet = useMemo(
    () => new Set(project?.completedItems ?? []),
    [project?.completedItems]
  );
  const completedCount = checklistSections.reduce(
    (sum, s) =>
      sum + s.items.filter((_, idx) => completedSet.has(`${s.prefix}:${idx}`)).length,
    0
  );
  const checklistPct =
    totalChecklistItems > 0 ? Math.round((completedCount / totalChecklistItems) * 100) : 0;

  if (!project) return null;

  return (
    <Dialog
      open={Boolean(project)}
      onClose={onClose}
      title={project.title}
      description={project.problemStatement}
      className="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Top Metadata & Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-3.5 py-2.5">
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
            {project.isCustom && <Badge variant="default">Custom Build</Badge>}
            {project.estimatedHours && (
              <span className="inline-flex items-center gap-1 text-xs text-[#71717A] tabular-nums">
                <Clock className="h-3.5 w-3.5" /> ~{project.estimatedHours} hrs
              </span>
            )}
          </div>

          {totalChecklistItems > 0 && (
            <span className="tabular-nums text-xs font-medium text-[#18181B]">
              {completedCount}/{totalChecklistItems} tasks ({checklistPct}%)
            </span>
          )}
        </div>

        {/* Workspace Tabs */}
        <div className="flex gap-1 border-b border-[#E8EAF0]">
          {(
            [
              { id: 'overview', label: 'Architecture & Scope', icon: Layers },
              { id: 'checklist', label: `Build Checklist (${completedCount}/${totalChecklistItems})`, icon: ListChecks },
              { id: 'submission', label: 'Links & Verification', icon: Rocket },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#635BFF] text-[#635BFF]'
                    : 'border-transparent text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Overview & Architecture */}
        {tab === 'overview' && (
          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1 text-sm">
            {project.whyRelevant && (
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3.5 text-xs leading-relaxed text-[#52525B]">
                <span className="font-semibold text-[#18181B]">Why This Matters: </span>
                {project.whyRelevant}
              </div>
            )}

            {project.architectureOverview && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  System Architecture
                </h4>
                <p className="rounded-lg border border-[#E8EAF0] bg-white p-3.5 text-[13px] leading-relaxed text-[#18181B]">
                  {project.architectureOverview}
                </p>
              </div>
            )}

            {project.implementationSteps && project.implementationSteps.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Step-by-Step Implementation Plan
                </h4>
                <ol className="space-y-2">
                  {project.implementationSteps.map((step, i) => (
                    <li
                      key={`${i}-${step}`}
                      className="flex items-start gap-2.5 rounded-lg border border-[#E8EAF0] bg-white px-3.5 py-2.5 text-[13px] text-[#18181B]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#635BFF]/10 text-[11px] font-semibold text-[#635BFF] tabular-nums">
                        {i + 1}
                      </span>
                      <span className="leading-snug">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {project.techStack && project.techStack.length > 0 && (
                <div>
                  <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Tech Stack
                  </h4>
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
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Skills Verified Upon Completion
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {project.targetSkills.map((skill) => (
                    <Badge key={skill} variant="primary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {project.expectedOutcome && (
              <div className="rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 p-3.5 text-xs leading-relaxed text-[#18181B]">
                <span className="font-semibold text-[#16A34A]">Portfolio Outcome: </span>
                {project.expectedOutcome}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Interactive Build Checklist */}
        {tab === 'checklist' && (
          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
            {totalChecklistItems > 0 && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[#52525B]">
                  <span>Build Progress</span>
                  <span className="tabular-nums">{checklistPct}%</span>
                </div>
                <Progress value={checklistPct} ariaLabel="Project checklist progress" />
              </div>
            )}

            {checklistSections.length === 0 ? (
              <p className="text-sm text-[#71717A]">No checklist items defined for this project.</p>
            ) : (
              checklistSections.map((section) => (
                <div key={section.prefix} className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    {section.title}
                  </h4>
                  <div className="space-y-1.5">
                    {section.items.map((item, idx) => {
                      const key = `${section.prefix}:${idx}`;
                      const checked = completedSet.has(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onToggleChecklistItem(project, key)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                            checked
                              ? 'border-[#16A34A]/30 bg-[#16A34A]/5 text-[#52525B]'
                              : 'border-[#E8EAF0] bg-white text-[#18181B] hover:bg-[#F8F9FC]'
                          }`}
                        >
                          {checked ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]" />
                          )}
                          <span className={checked ? 'line-through' : ''}>{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Submission, Links & Verification */}
        {tab === 'submission' && (
          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ws-repo-url">GitHub Repository URL</Label>
                <div className="flex gap-1.5">
                  <Input
                    id="ws-repo-url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/username/project"
                  />
                  {repoUrl.trim() && (
                    <a
                      href={repoUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E8EAF0] bg-white text-[#52525B] hover:text-[#18181B]"
                      title="Open repository"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ws-demo-url">Live Demo / Deployed URL</Label>
                <div className="flex gap-1.5">
                  <Input
                    id="ws-demo-url"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="https://your-project.vercel.app"
                  />
                  {demoUrl.trim() && (
                    <a
                      href={demoUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E8EAF0] bg-white text-[#52525B] hover:text-[#18181B]"
                      title="Open live demo"
                    >
                      <Globe className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-build-notes">Engineering &amp; Architecture Notes</Label>
              <Textarea
                id="ws-build-notes"
                rows={4}
                value={buildNotes}
                onChange={(e) => setBuildNotes(e.target.value)}
                placeholder="Document key design decisions, benchmarks, or challenges solved..."
              />
            </div>

            {project.evaluationCriteria.length > 0 && (
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3.5">
                <p className="mb-1.5 text-xs font-semibold text-[#18181B]">
                  Evaluation Rubric
                </p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-[#52525B]">
                  {project.evaluationCriteria.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                size="sm"
                variant="secondary"
                isLoading={saving}
                onClick={() => onSaveDetails(project, { repoUrl, demoUrl, buildNotes })}
              >
                <Save className="h-3.5 w-3.5" /> Save Links &amp; Notes
              </Button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EAF0] pt-4">
          <div>
            {!confirmDelete ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-[#DC2626] hover:bg-[#DC2626]/10 hover:text-[#DC2626]"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                  isLoading={saving}
                  onClick={() => onDelete(project)}
                >
                  Confirm Delete
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {project.status === 'saved' && (
              <Button
                size="sm"
                isLoading={saving}
                onClick={() => onStatusChange(project, 'in_progress', repoUrl, demoUrl, buildNotes)}
              >
                <FolderGit2 className="h-3.5 w-3.5" /> Start Building
              </Button>
            )}

            {project.status === 'in_progress' && (
              <Button
                size="sm"
                isLoading={saving}
                onClick={() => onStatusChange(project, 'completed', repoUrl, demoUrl, buildNotes)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Complete &amp; Verify Skills
              </Button>
            )}

            {project.status === 'completed' && (
              <Button
                size="sm"
                variant="secondary"
                isLoading={saving}
                onClick={() => onStatusChange(project, 'in_progress', repoUrl, demoUrl, buildNotes)}
              >
                Reopen Project
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
