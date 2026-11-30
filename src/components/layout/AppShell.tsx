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
  Search,
  Settings,
  Sparkles,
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
  const [quickQuery, setQuickQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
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
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'CP';
  const roleLabel = onboardingComplete && profile?.target_role_slug ? targetRoleTitle : 'Profile Incomplete';
  const searchMatches = quickQuery.trim()
    ? navItems.filter((item) =>
        item.label.toLowerCase().includes(quickQuery.trim().toLowerCase())
      )
    : [];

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

        <div className="border-b border-[#E6E8F2] px-4 py-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#FAFAFF] p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#635BFF] via-[#8B5CF6] to-[#22D3EE] text-xs font-bold text-white shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#15162B]">{displayName}</p>
              <p className="truncate text-[11px] text-[#646881]">{roleLabel}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-[#E6E8F2] p-4">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#635BFF] via-[#7C3AED] to-[#06B6D4] p-4 text-white shadow-[0_12px_28px_-10px_rgba(99,91,255,0.55)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/15 blur-xl"
            />
            <div className="relative space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/85">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> Readiness
                </span>
                <span className="tabular-nums text-sm font-bold text-white">
                  {onboardingComplete ? `${readinessScore}%` : 'Pending'}
                </span>
              </div>
              {onboardingComplete && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, readinessScore))}%` }}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate(onboardingComplete ? '/assessment' : '/onboarding')}
                className="mt-1 w-full rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-[#15162B] shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                {onboardingComplete ? 'Take Assessment' : 'Complete Profile'}
              </button>
            </div>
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

            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                placeholder="Jump to page..."
                aria-label="Jump to page"
                className="h-8 w-48 rounded-lg border border-[#E6E8F2] bg-[#FAFAFF] pl-8 pr-3 text-xs text-[#15162B] placeholder:text-[#94A3B8] focus:w-60 focus:border-[#635BFF] focus:bg-white focus:outline-none transition-all"
              />
              {searchFocused && searchMatches.length > 0 && (
                <div className="absolute left-0 top-9 z-50 w-56 rounded-xl border border-[#E6E8F2] bg-white p-1.5 shadow-lg">
                  {searchMatches.map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.to}
                        type="button"
                        onMouseDown={() => {
                          navigate(m.to);
                          setQuickQuery('');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#15162B] hover:bg-[#F1EEFF] hover:text-[#635BFF]"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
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
