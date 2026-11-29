import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BrainCircuit,
  Briefcase,
  Compass,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareCode,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { AmbientOrbBackground } from '@/components/ui/motion-primitives';
import { useAuth } from '@/hooks/useAuth';
import { notify } from '@/lib/feedback';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/career-explorer', label: 'Career Explorer', icon: Briefcase },
  { to: '/assessment', label: 'Skill Assessment', icon: Target },
  { to: '/skill-gaps', label: 'Skill Gap Analysis', icon: BrainCircuit },
  { to: '/roadmap', label: 'My Roadmap', icon: Map },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/interview', label: 'Interview Prep', icon: MessageSquareCode },
  { to: '/progress', label: 'Progress', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export interface AppShellProps {
  children: ReactNode;
  targetRoleTitle: string;
  readinessScore: number;
}

export function AppShell({ children, targetRoleTitle, readinessScore }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  const onboardingComplete = Boolean(profile?.onboarding_completed);
  const activeItem =
    navItems.find((item) => item.to === location.pathname) ??
    (location.pathname === '/onboarding'
      ? { to: '/onboarding', label: 'Complete Profile', icon: Compass }
      : navItems[0]);
  const displayName = profile?.full_name || user?.displayName || user?.email || 'Student';
  const roleLabel = onboardingComplete && profile?.target_role_slug ? targetRoleTitle : 'Profile Incomplete';

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 px-3 py-4">
      {navItems.map(({ to, label, icon: Icon }) => {
        const isActive = location.pathname === to;
        const isLocked = !onboardingComplete && to !== '/settings';
        return (
          <NavLink
            key={to}
            to={to}
            onClick={(e) => {
              if (isLocked) {
                e.preventDefault();
                notify.warning('First complete your profile to continue.');
                if (location.pathname !== '/onboarding') {
                  navigate('/onboarding');
                }
                return;
              }
              onNavigate?.();
            }}
            className={cn(
              'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/30',
              isActive
                ? 'text-[#635BFF]'
                : isLocked
                  ? 'text-[#71717A]/60 hover:bg-[#F8F9FC]'
                  : 'text-[#71717A] hover:bg-[#F8F9FC] hover:text-[#18181B]'
            )}
          >
            {isActive && (
              <motion.span
                layoutId="sidebar-active-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg border border-[#635BFF]/20 bg-gradient-to-r from-[#635BFF]/[0.11] to-[#8B5CF6]/[0.08]"
              />
            )}
            <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
            <span className="relative z-10">{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="relative flex h-[100dvh] overflow-hidden bg-[#FAFAFF] text-[#15162B]">
      <AmbientOrbBackground />
      {/* Desktop Sidebar — fixed full height */}
      <aside className="hidden h-full w-64 shrink-0 flex-col border-r border-[#E6E8F2] bg-white/90 backdrop-blur-md lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-[#E6E8F2] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white shadow-[0_4px_12px_-2px_rgba(99,91,255,0.45)]">
            <Compass className="h-4 w-4" strokeWidth={2} />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[#15162B]">
            CareerPilot <span className="text-gradient-brand">AI</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-[#E6E8F2] p-4">
          <div className="rounded-xl border border-[#635BFF]/20 bg-gradient-to-br from-[#F1EEFF] to-white p-3.5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#635BFF]">
              Target Role
            </p>
            <p className="mt-1 truncate text-[13px] font-semibold text-[#15162B]">
              {roleLabel}
            </p>
            <div className="mt-2.5 flex items-center justify-between text-xs text-[#646881]">
              <span>Readiness</span>
              <span className="tabular-nums font-semibold text-[#635BFF]">
                {onboardingComplete ? `${readinessScore}%` : 'Pending'}
              </span>
            </div>
            {onboardingComplete && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/90">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#635BFF] via-[#8B5CF6] to-[#22D3EE] transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, readinessScore))}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 bg-black/25"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex w-60 flex-col border-r border-[#E8EAF0] bg-white"
            >
              <div className="flex h-14 items-center justify-between border-b border-[#E8EAF0] px-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#635BFF] text-white">
                    <Compass className="h-4 w-4" strokeWidth={2} />
                  </div>
                  <span className="text-[15px] font-semibold text-[#18181B]">
                    CareerPilot AI
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F8F9FC] hover:text-[#18181B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {renderNavLinks(() => setMobileOpen(false))}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content — fixed topbar + independently scrollable center */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#E6E8F2] bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#E8EAF0] p-1.5 text-[#71717A] hover:bg-[#F8F9FC] hover:text-[#18181B] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-semibold text-[#18181B] sm:text-[15px]">
              {activeItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge variant={onboardingComplete ? 'default' : 'warning'} className="hidden sm:inline-flex">
              {roleLabel}
            </Badge>
            {onboardingComplete && (
              <Badge variant="primary" className="tabular-nums">
                {readinessScore}% Ready
              </Badge>
            )}
            <span className="hidden text-xs font-medium text-[#71717A] md:inline">
              {displayName}
            </span>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/');
              }}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8EAF0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] transition-colors hover:bg-[#F8F9FC] hover:text-[#18181B]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-[1280px]">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
