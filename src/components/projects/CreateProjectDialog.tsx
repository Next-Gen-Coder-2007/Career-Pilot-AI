import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { ProjectDifficulty } from '@/types/database';
import type { CreateCustomProjectInput } from '@/services/project.service';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CreateProjectDialogProps {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onCreate: (input: CreateCustomProjectInput) => Promise<void>;
}

function splitCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CreateProjectDialog({
  open,
  saving,
  onClose,
  onCreate,
}: CreateProjectDialogProps) {
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<ProjectDifficulty>('intermediate');
  const [estimatedHours, setEstimatedHours] = useState('16');
  const [problemStatement, setProblemStatement] = useState('');
  const [techStackRaw, setTechStackRaw] = useState('');
  const [targetSkillsRaw, setTargetSkillsRaw] = useState('');
  const [deliverablesRaw, setDeliverablesRaw] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const deliverables = deliverablesRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    await onCreate({
      title,
      difficulty,
      problemStatement,
      estimatedHours: Number(estimatedHours) || 16,
      techStack: splitCommaList(techStackRaw),
      targetSkills: splitCommaList(targetSkillsRaw),
      deliverables: deliverables.length > 0 ? deliverables : ['Working repository and README'],
      repoUrl,
      demoUrl,
    });

    setTitle('');
    setProblemStatement('');
    setTechStackRaw('');
    setTargetSkillsRaw('');
    setDeliverablesRaw('');
    setRepoUrl('');
    setDemoUrl('');
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Custom Portfolio Project"
      description="Track a hackathon build, internship project, or personal engineering work in your CareerPilot portfolio."
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="custom-title">Project Title</Label>
          <Input
            id="custom-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Distributed Rate Limiter & Telemetry Gateway"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="custom-difficulty">Tier</Label>
            <select
              id="custom-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as ProjectDifficulty)}
              className="h-9 w-full rounded-lg border border-[#E8EAF0] bg-white px-3 text-sm text-[#18181B] focus:border-[#635BFF] focus:outline-none"
            >
              <option value="starter">Starter</option>
              <option value="intermediate">Intermediate</option>
              <option value="capstone">Capstone</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custom-hours">Estimated Hours</Label>
            <Input
              id="custom-hours"
              type="number"
              min={2}
              max={200}
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="custom-problem">Problem Statement &amp; Scope</Label>
          <Textarea
            id="custom-problem"
            required
            rows={3}
            value={problemStatement}
            onChange={(e) => setProblemStatement(e.target.value)}
            placeholder="Describe what the system solves and the engineering constraints..."
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="custom-stack">Tech Stack (comma-separated)</Label>
            <Input
              id="custom-stack"
              value={techStackRaw}
              onChange={(e) => setTechStackRaw(e.target.value)}
              placeholder="TypeScript, React, Redis, Docker"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custom-skills">Skills Demonstrated (comma-separated)</Label>
            <Input
              id="custom-skills"
              value={targetSkillsRaw}
              onChange={(e) => setTargetSkillsRaw(e.target.value)}
              placeholder="System Design, API Security"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="custom-deliverables">Key Deliverables (one per line)</Label>
          <Textarea
            id="custom-deliverables"
            rows={2}
            value={deliverablesRaw}
            onChange={(e) => setDeliverablesRaw(e.target.value)}
            placeholder="Token bucket middleware&#10;Load test benchmark report"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="custom-repo">GitHub Repo URL (optional)</Label>
            <Input
              id="custom-repo"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custom-demo">Live Demo URL (optional)</Label>
            <Input
              id="custom-demo"
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            <Plus className="h-4 w-4" /> Add Project
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
