import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Clock, Flame, Plus, Target } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import { notify } from '@/lib/feedback';
import {
  fetchDashboardSnapshot,
  logStudyHours,
  type DashboardSnapshot,
} from '@/services/readiness.service';
import type { StudyActivityType } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatCard } from '@/components/ui/stat-card';
import { AssessmentTrendChart } from '@/components/charts/AssessmentTrendChart';

export function ProgressPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role, weeklyHours } = useCareerPilot();

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [hoursInput, setHoursInput] = useState('1.5');
  const [activityType, setActivityType] = useState<StudyActivityType>('milestone');
  const [logNote, setLogNote] = useState('');
  const [logging, setLogging] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchDashboardSnapshot(user.uid, role.slug);
      if (res.success) setSnapshot(res.data);
    } catch {
      notify.error('Failed to load learning progress.');
    } finally {
      setLoading(false);
    }
  }, [user, role.slug]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || logging) return;
    const parsed = Number(hoursInput);
    if (Number.isNaN(parsed) || parsed <= 0 || parsed > 24) {
      notify.error('Enter study hours between 0.5 and 24.');
      return;
    }
    setLogging(true);
    try {
      const res = await logStudyHours(user.uid, parsed, activityType, logNote);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      setLogDialogOpen(false);
      setLogNote('');
      notify.success(`Logged ${parsed} hrs`);
      await load();
    } catch {
      notify.error('Unable to log study hours. Please retry.');
    } finally {
      setLogging(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const logs = snapshot?.studyLogs ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Learning Progress &amp; Study Logs
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            <span className="tabular-nums font-medium text-[#18181B]">
              {snapshot?.weeklyHoursLogged ?? 0} / {weeklyHours} hrs
            </span>{' '}
            logged this week across assessments, milestones, and builds.
          </p>
        </div>

        <Button size="sm" onClick={() => setLogDialogOpen(true)}>
          <Plus className="h-4 w-4" /> Log Study Hours
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Logged This Week"
          value={snapshot?.weeklyHoursLogged ?? 0}
          suffix="h"
          pill={`Goal ${weeklyHours}h`}
          tone="cyan"
          icon={Clock}
          onClick={() => setLogDialogOpen(true)}
        />
        <StatCard
          label="Assessments Done"
          value={snapshot?.completedAssessmentsCount ?? 0}
          tone="indigo"
          icon={Award}
          onClick={() => navigate('/assessment')}
        />
        <StatCard
          label="Milestones Done"
          value={snapshot?.milestones.filter((m) => m.status === 'completed').length ?? 0}
          suffix={`/${snapshot?.milestones.length ?? 0}`}
          tone="emerald"
          icon={Target}
          onClick={() => navigate('/roadmap')}
        />
        <StatCard
          label="Study Sessions"
          value={logs.length}
          tone="amber"
          icon={Flame}
        />
      </div>

      <AssessmentTrendChart
        history={snapshot?.assessmentHistory ?? []}
        onStartAssessment={() => navigate('/assessment')}
      />

      <Card>
        <CardHeader>
          <CardTitle>Recent Study Activity (Last 7 Days)</CardTitle>
          <CardDescription>Persisted sessions recorded in Firestore</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No study sessions logged this week"
              description="Log your milestone, project, or interview practice hours to track weekly consistency."
              actionLabel="Log Study Session"
              onAction={() => setLogDialogOpen(true)}
            />
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-4 py-3 text-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="primary" className="capitalize">
                        {log.activity_type}
                      </Badge>
                      <span className="text-xs text-[#71717A]">
                        {new Date(log.logged_at).toLocaleDateString()}
                      </span>
                    </div>
                    {log.note && <p className="mt-1 text-xs text-[#18181B]">{log.note}</p>}
                  </div>
                  <span className="tabular-nums text-sm font-semibold text-[#18181B]">
                    {log.hours_logged} hrs
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        title="Log Study Session"
        description="Record real learning hours to track your weekly commitment."
      >
        <form onSubmit={handleLog} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prog-hours">Hours Logged</Label>
              <Input
                id="prog-hours"
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prog-type">Activity Type</Label>
              <select
                id="prog-type"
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
            <Label htmlFor="prog-note">Note (optional)</Label>
            <Input
              id="prog-note"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="e.g., Completed Firestore security rules exercises"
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
