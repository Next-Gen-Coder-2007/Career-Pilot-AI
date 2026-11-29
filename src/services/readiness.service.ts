import {
  addDoc,
  collection,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import type { ApiResponse, RoadmapMilestoneDTO } from '@/types/api';
import type {
  AssessmentDoc,
  PortfolioProjectRow,
  RoadmapDoc,
  StudyActivityType,
  StudyLogRow,
} from '@/types/database';

export interface AssessmentHistoryPoint {
  id: string;
  dateLabel: string;
  score: number;
  roleSlug: string;
}

export interface DashboardSnapshot {
  assessmentHistory: AssessmentHistoryPoint[];
  completedAssessmentsCount: number;
  milestones: RoadmapMilestoneDTO[];
  completedTasksCount: number;
  totalTasksCount: number;
  projects: PortfolioProjectRow[];
  studyLogs: StudyLogRow[];
  weeklyHoursLogged: number;
}

export async function fetchDashboardSnapshot(
  userId: string,
  roleSlug: string
): Promise<ApiResponse<DashboardSnapshot>> {
  if (!isFirebaseConfigured) {
    return {
      success: true,
      data: {
        assessmentHistory: [],
        completedAssessmentsCount: 0,
        milestones: [],
        completedTasksCount: 0,
        totalTasksCount: 0,
        projects: [],
        studyLogs: [],
        weeklyHoursLogged: 0,
      },
      error: null,
    };
  }

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [assessmentsSnap, roadmapsSnap, projectsSnap, logsSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', userId, 'assessments'),
          where('status', '==', 'completed')
        )
      ),
      getDocs(
        query(
          collection(db, 'users', userId, 'roadmaps'),
          where('isActive', '==', true)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', userId, 'projects'),
          where('role_slug', '==', roleSlug)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', userId, 'progress'),
          where('logged_at', '>=', sevenDaysAgo)
        )
      ),
    ]);

    const assessmentRows = assessmentsSnap.docs
      .map((d) => ({
        ...(d.data() as AssessmentDoc),
        id: d.id,
      }))
      .sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''));

    const matchingRoadmaps = roadmapsSnap.docs
      .map((d) => d.data() as RoadmapDoc)
      .filter((r) => r.roleSlug === roleSlug)
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

    const milestones: RoadmapMilestoneDTO[] =
      matchingRoadmaps.length > 0 ? matchingRoadmaps[0].milestones ?? [] : [];

    let completedTasksCount = 0;
    let totalTasksCount = 0;
    for (const m of milestones) {
      const tasks = m.tasks ?? [];
      totalTasksCount += tasks.length;
      completedTasksCount += tasks.filter((t) => t.completed).length;
    }

    const assessmentHistory: AssessmentHistoryPoint[] = assessmentRows
      .filter((a) => typeof a.overallScore === 'number' && a.completedAt)
      .map((a) => ({
        id: a.id,
        dateLabel: new Date(a.completedAt!).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        score: a.overallScore ?? 0,
        roleSlug: a.roleSlug,
      }));

    const studyLogs = logsSnap.docs
      .map((d) => ({
        ...(d.data() as StudyLogRow),
        id: d.id,
      }))
      .sort((a, b) => b.logged_at.localeCompare(a.logged_at));

    const weeklyHoursLogged = studyLogs.reduce(
      (acc, l) => acc + Number(l.hours_logged),
      0
    );

    const projects = projectsSnap.docs
      .map((d) => ({
        ...(d.data() as PortfolioProjectRow),
        id: d.id,
      }))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    return {
      success: true,
      data: {
        assessmentHistory,
        completedAssessmentsCount: assessmentRows.length,
        milestones,
        completedTasksCount,
        totalTasksCount,
        projects,
        studyLogs,
        weeklyHoursLogged: Math.round(weeklyHoursLogged * 10) / 10,
      },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to load dashboard.',
      },
    };
  }
}

export async function logStudyHours(
  userId: string,
  hoursLogged: number,
  activityType: StudyActivityType,
  note: string
): Promise<ApiResponse<StudyLogRow>> {
  if (!isFirebaseConfigured) {
    return {
      success: false,
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Firebase is not configured.' },
    };
  }

  try {
    const row: Omit<StudyLogRow, 'id'> = {
      user_id: userId,
      hours_logged: hoursLogged,
      activity_type: activityType,
      note: note.trim() || null,
      logged_at: new Date().toISOString(),
    };
    const ref = await addDoc(collection(db, 'users', userId, 'progress'), row);
    await updateDoc(ref, { id: ref.id });

    return { success: true, data: { ...row, id: ref.id }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Failed to log study session.',
      },
    };
  }
}
