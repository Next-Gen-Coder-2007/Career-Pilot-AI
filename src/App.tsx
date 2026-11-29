import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/hooks/useAuth';
import { useGlobalErrorCatcher } from '@/hooks/useGlobalErrorCatcher';
import { CareerPilotProvider, useCareerPilot } from '@/context/CareerPilotContext';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/layout/PublicOnlyRoute';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { Skeleton } from '@/components/ui/skeleton';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const AuthPage = lazy(() => import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const VerifyEmailPage = lazy(() =>
  import('@/pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const OnboardingAssessmentPage = lazy(() =>
  import('@/pages/OnboardingAssessmentPage').then((m) => ({
    default: m.OnboardingAssessmentPage,
  }))
);
const AssessmentPage = lazy(() =>
  import('@/pages/AssessmentPage').then((m) => ({ default: m.AssessmentPage }))
);
const CareerIntelligencePage = lazy(() =>
  import('@/pages/CareerIntelligencePage').then((m) => ({
    default: m.CareerIntelligencePage,
  }))
);
const CareerExplorerPage = lazy(() =>
  import('@/pages/CareerExplorerPage').then((m) => ({ default: m.CareerExplorerPage }))
);
const RoadmapPage = lazy(() =>
  import('@/pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const ProjectsPage = lazy(() =>
  import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const ProgressPage = lazy(() =>
  import('@/pages/ProgressPage').then((m) => ({ default: m.ProgressPage }))
);
const InterviewPrepPage = lazy(() =>
  import('@/pages/InterviewPrepPage').then((m) => ({ default: m.InterviewPrepPage }))
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

function ProtectedShellRoutes() {
  const { role, readiness } = useCareerPilot();

  return (
    <AppShell targetRoleTitle={role.title} readinessScore={readiness.overallScore}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/career-explorer" element={<CareerExplorerPage />} />
          <Route path="/assessment" element={<AssessmentPage />} />
          <Route path="/skill-gaps" element={<CareerIntelligencePage />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/settings" element={<OnboardingAssessmentPage />} />
          <Route path="/onboarding" element={<OnboardingAssessmentPage />} />
          <Route path="/interview" element={<InterviewPrepPage />} />
          {/* Legacy route aliases */}
          <Route path="/careers" element={<Navigate to="/career-explorer" replace />} />
          <Route path="/intelligence" element={<Navigate to="/skill-gaps" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export function App() {
  useGlobalErrorCatcher();

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider>
              <CareerPilotProvider>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    {/* Public Marketing & Auth Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route
                      path="/login"
                      element={
                        <PublicOnlyRoute>
                          <AuthPage initialMode="login" />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/register"
                      element={
                        <PublicOnlyRoute>
                          <AuthPage initialMode="register" />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/forgot-password"
                      element={
                        <PublicOnlyRoute>
                          <AuthPage initialMode="reset" />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route path="/auth" element={<Navigate to="/login" replace />} />
                    <Route path="/verify-email" element={<VerifyEmailPage />} />

                    {/* Protected Application Workspace */}
                    <Route
                      path="/*"
                      element={
                        <ProtectedRoute>
                          <ProtectedShellRoutes />
                        </ProtectedRoute>
                      }
                    />
                  </Routes>
                </Suspense>
                <Toaster position="bottom-right" duration={5000} richColors closeButton />
              </CareerPilotProvider>
            </AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
