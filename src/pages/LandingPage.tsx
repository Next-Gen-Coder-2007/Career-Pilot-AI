import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Compass,
  FolderGit2,
  Map,
  Menu,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { useAuth } from '@/hooks/useAuth';
import { useLenisScroll } from '@/hooks/useLenisScroll';
import { CAREER_ROLES } from '@/lib/career-data';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ParallaxLayer } from '@/components/ui/motion-primitives';
import { cn } from '@/lib/utils';

const HERO_PREVIEW_ROLES = [
  {
    id: 'full-stack',
    label: 'Full Stack',
    title: 'Full Stack Developer',
    readiness: 74,
    skills: [
      { name: 'TypeScript', pct: 85 },
      { name: 'React', pct: 80 },
      { name: 'PostgreSQL', pct: 40 },
    ],
    milestone: 'Phase 2 · Relational Modeling & Query Optimization',
    project: 'Multi-Tenant Telemetry API with Indexing',
    insight:
      'Your React & TypeScript fundamentals are verified. Closing your database modeling gap will lift readiness above 85%.',
  },
  {
    id: 'ai-ml',
    label: 'AI/ML',
    title: 'AI/ML Engineer',
    readiness: 68,
    skills: [
      { name: 'Python', pct: 90 },
      { name: 'Prompt & Schema Design', pct: 75 },
      { name: 'Model Evaluation', pct: 35 },
    ],
    milestone: 'Phase 2 · Structured Evaluation Harnesses & RAG',
    project: 'Citation-Grounded Retrieval Evaluator',
    insight:
      'Strong Python baseline. Adding automated evaluation metrics and RAG chunking benchmarks is your fastest path forward.',
  },
  {
    id: 'devops',
    label: 'DevOps',
    title: 'DevOps Engineer',
    readiness: 62,
    skills: [
      { name: 'Linux & Networking', pct: 75 },
      { name: 'CI/CD Pipelines', pct: 65 },
      { name: 'Containers & K8s', pct: 30 },
    ],
    milestone: 'Phase 2 · Multi-Stage Containers & Health Probes',
    project: 'Zero-Downtime Canary Deployment Pipeline',
    insight:
      'Solid Linux scripting foundation. Focus next on container orchestration and automated rollback checks.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How is CareerPilot AI different from generic tutorial playlists?',
    a: 'Instead of giving everyone the same static checklist, CareerPilot benchmarks your chosen target role and exact tech stack, tests your practical debugging and architecture skills, and builds a week-by-week roadmap calibrated to your weekly hours.',
  },
  {
    q: 'Can I master a custom tech stack like FastAPI, Angular, Spring Boot, or PyTorch?',
    a: 'Yes. During onboarding you specify your exact programming languages, target frameworks, and custom role. Every generated assessment, roadmap milestone, and portfolio build adapts strictly to your chosen stack.',
  },
  {
    q: 'How does the fullscreen assessment prevent inflated readiness scores?',
    a: 'Assessments run in a distraction-free fullscreen workspace with pacing timers, code-snippet debugging, and scenario questions. Unanswered items are scored 0 and separated from incorrect attempts.',
  },
  {
    q: 'Is my data private and persisted across sessions?',
    a: 'Yes. All assessments, roadmaps, portfolio checklists, and study logs are stored under your authenticated Firebase account with per-user Firestore security rules.',
  },
];

const PROBLEMS = [
  {
    num: '01',
    title: 'Unclear career direction',
    desc: 'Overlapping titles like Full-Stack, Backend, and Platform Engineering make it hard to pick the right path.',
  },
  {
    num: '02',
    title: 'No objective skill baseline',
    desc: 'Listing technologies on a resume says little about whether you can actually debug, design, or ship them.',
  },
  {
    num: '03',
    title: 'Confusing role expectations',
    desc: 'Job posts list dozens of tools without distinguishing core requirements from nice-to-have skills.',
  },
  {
    num: '04',
    title: 'Random learning without a plan',
    desc: 'Jumping between disconnected tutorials wastes weeks on topics you already know.',
  },
  {
    num: '05',
    title: 'Projects that lack signal',
    desc: 'Generic CRUD or weather apps fail to prove real engineering judgment to technical interviewers.',
  },
  {
    num: '06',
    title: 'No way to measure progress',
    desc: 'Without evidence-backed milestones, it is impossible to know how close you are to readiness.',
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Set Your Goal', desc: 'Choose your target career role and weekly hours.' },
  { step: '02', title: 'Discover Your Skills', desc: 'Complete an AI-powered diagnostic assessment.' },
  { step: '03', title: 'Understand Your Gaps', desc: 'See the exact competencies you need to improve.' },
  { step: '04', title: 'Follow Your Roadmap', desc: 'Learn through structured weekly milestones.' },
  { step: '05', title: 'Build Real Projects', desc: 'Develop gap-targeted portfolio evidence.' },
  { step: '06', title: 'Track Your Growth', desc: 'Measure readiness evolution over time.' },
];

const FEATURED_ROLES = CAREER_ROLES.filter((r) =>
  [
    'software-engineer',
    'full-stack-developer',
    'frontend-developer',
    'backend-developer',
    'ai-ml-engineer',
    'data-analyst',
    'devops-engineer',
  ].includes(r.slug)
);

const REVEAL_PROPS = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.18 },
  transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
};

export function LandingPage() {
  useLenisScroll(true);
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const [selectedRoleSlug, setSelectedRoleSlug] = useState(FEATURED_ROLES[0].slug);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const heroPreview = HERO_PREVIEW_ROLES[activeHeroIdx];
  const selectedRole =
    FEATURED_ROLES.find((r) => r.slug === selectedRoleSlug) ?? FEATURED_ROLES[0];

  const navLinks = [
    { href: '#features', label: 'Features' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#career-paths', label: 'Career Paths' },
    { href: '#about', label: 'About' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#18181B]">
      {/* Scroll Progress Hairline */}
      <motion.div
        style={{ scaleX }}
        className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#635BFF] to-[#7C3AED]"
      />

      {/* SECTION 1 — STICKY NAVIGATION BAR */}
      <header
        className={cn(
          'sticky top-0 z-40 transition-all duration-200',
          scrolled
            ? 'border-b border-[#E8EAF0] bg-white/95 shadow-[0_1px_3px_rgba(16,24,40,0.04)] backdrop-blur-md'
            : 'border-b border-transparent bg-transparent'
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#635BFF] text-white shadow-[0_1px_2px_rgba(99,91,255,0.3)]">
              <Compass className="h-4 w-4" strokeWidth={2} />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">
              CareerPilot AI
            </span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm">
                  Go to Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Get Started <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-[#E8EAF0] bg-white p-2 text-[#18181B] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border-b border-[#E8EAF0] bg-white px-4 pb-4 md:hidden"
            >
              <div className="flex flex-col gap-3 pt-2">
                {navLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-medium text-[#71717A] hover:text-[#18181B]"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="flex gap-2 pt-2">
                  <Link to="/login" className="flex-1">
                    <Button variant="secondary" size="sm" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/register" className="flex-1">
                    <Button size="sm" className="w-full">
                      Get Started
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* SECTION 2 — SPLIT DARK-NAVY SHOWCASE HERO */}
        <section className="bg-grain-subtle relative overflow-hidden border-b border-[#2A2C4E] bg-[#15162B] text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#635BFF]/30 blur-[110px]" />
          <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-[#22D3EE]/20 blur-[120px]" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-64 w-64 rounded-full bg-[#8B5CF6]/25 blur-[110px]" />
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <Badge className="border-white/15 bg-white/10 text-[#22D3EE]">
                AI-Powered Career Intelligence
              </Badge>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-[48px] sm:leading-[1.08]">
                Your Career Doesn&apos;t Need{' '}
                <span className="bg-gradient-to-r from-[#22D3EE] via-[#8B5CF6] to-[#635BFF] bg-clip-text text-transparent">
                  Guesswork.
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#CBD5E1]">
                Discover where you stand, pinpoint your exact skill gaps, and follow an
                AI-powered learning journey calibrated to the tech stack and role you want to master.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to={user ? '/dashboard' : '/register'}>
                  <Button size="lg">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                  >
                    Explore Platform
                  </Button>
                </a>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-6 text-xs">
                <div>
                  <p className="font-semibold text-[#22D3EE]">Fullscreen Quiz</p>
                  <p className="mt-0.5 text-[#94A3B8]">Code &amp; scenario grading</p>
                </div>
                <div>
                  <p className="font-semibold text-[#34D399]">Any Tech Stack</p>
                  <p className="mt-0.5 text-[#94A3B8]">Zero forced defaults</p>
                </div>
                <div>
                  <p className="font-semibold text-[#FBBF24]">AI Voice Coach</p>
                  <p className="mt-0.5 text-[#94A3B8]">Live mock interviews</p>
                </div>
              </div>
            </motion.div>

            {/* Interactive Layered Dashboard Preview with Parallax Depth */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative lg:col-span-6"
            >
              <ParallaxLayer offsetY={26} className="pointer-events-none absolute -inset-6 -z-10">
                <div className="h-full w-full rounded-3xl bg-gradient-to-tr from-[#635BFF]/30 via-[#22D3EE]/15 to-transparent blur-2xl" />
              </ParallaxLayer>
              <ParallaxLayer offsetY={14}>
                <div className="rounded-2xl border border-white/15 bg-white/[0.97] p-5 text-[#15162B] shadow-[0_24px_60px_rgba(0,0,0,0.45)] ring-1 ring-white/20">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EAF0] pb-3.5">
                  <div className="flex items-center gap-1 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-1">
                    {HERO_PREVIEW_ROLES.map((r, idx) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setActiveHeroIdx(idx)}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                          activeHeroIdx === idx
                            ? 'bg-white text-[#635BFF] shadow-sm'
                            : 'text-[#71717A] hover:text-[#18181B]'
                        )}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default">Illustrative Preview</Badge>
                    <Badge variant="primary" className="tabular-nums">
                      {heroPreview.readiness}% Ready
                    </Badge>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={heroPreview.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-3 rounded-xl border border-[#E8EAF0] bg-[#F8F9FC] p-3.5">
                        <p className="text-xs font-semibold text-[#18181B]">
                          {heroPreview.title}
                        </p>
                        {heroPreview.skills.map((s) => (
                          <div key={s.name} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="font-medium text-[#18181B]">{s.name}</span>
                              <span className="tabular-nums text-[#71717A]">{s.pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8EAF0]">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${s.pct}%` }}
                                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#7C3AED]"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-3">
                        <div className="rounded-xl border border-[#E8EAF0] bg-white p-3.5">
                          <p className="text-xs font-semibold text-[#18181B]">Next Milestone</p>
                          <p className="mt-1 text-xs text-[#71717A]">{heroPreview.milestone}</p>
                        </div>
                        <div className="rounded-xl border border-[#E8EAF0] bg-white p-3.5">
                          <p className="text-xs font-semibold text-[#18181B]">Recommended Build</p>
                          <p className="mt-1 text-xs text-[#71717A]">{heroPreview.project}</p>
                        </div>
                      </div>
                    </div>

                    <div className="ai-insight-surface mt-4 rounded-xl p-3.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#635BFF]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AI Insight</span>
                      </div>
                      <p className="mt-1 text-xs text-[#71717A]">{heroPreview.insight}</p>
                    </div>
                  </motion.div>
                </AnimatePresence>
                </div>
              </ParallaxLayer>
            </motion.div>
          </div>
        </section>

        {/* SECTION 3 — TRUST / VALUE STRIP */}
        <section className="border-b border-[#E8EAF0] bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 sm:px-6 lg:grid-cols-4">
            {[
              'Personalized career guidance',
              'Evidence-based skill evaluation',
              'Adaptive learning journeys',
              'Practical project development',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 text-xs font-medium text-[#71717A] sm:text-sm"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#635BFF]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 4 — THE PROBLEM (EDITORIAL LAYOUT) */}
        <motion.section
          id="about"
          {...REVEAL_PROPS}
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge variant="warning">The Challenge</Badge>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
                Knowing what you want is easy. Knowing how to get there is harder.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                Students rarely fail from lack of effort—they stall because generic advice treats
                every learner identically and confuses passive consumption with verified readiness.
              </p>
            </div>

            <div className="divide-y divide-[#E8EAF0] rounded-xl border border-[#E8EAF0] bg-white lg:col-span-7">
              {PROBLEMS.map((p) => (
                <div
                  key={p.num}
                  className="flex items-start gap-4 p-4 transition-colors hover:bg-[#F8F9FC]/60 sm:p-5"
                >
                  <span className="tabular-nums text-xs font-semibold text-[#635BFF]">
                    {p.num}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#18181B]">{p.title}</h3>
                    <p className="mt-0.5 text-[13px] text-[#71717A]">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* SECTION 5 — THE SOLUTION */}
        <motion.section
          {...REVEAL_PROPS}
          className="border-y border-[#E8EAF0] bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="success">Connected System</Badge>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
                One intelligent system. Your entire career journey.
              </h2>
              <p className="mt-3 text-sm text-[#71717A]">
                Every stage feeds verified evidence into the next, adapting dynamically as your
                skills grow.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                'Discover Direction',
                'Assess Abilities',
                'Identify Gaps',
                'Build Roadmap',
                'Develop Projects',
                'Measure Progress',
              ].map((stage, i) => (
                <motion.div
                  key={stage}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16 }}
                  className="rounded-xl border border-[#E8EAF0] bg-[#F8F9FC] p-4 text-center transition-colors hover:border-[#635BFF]/40"
                >
                  <span className="tabular-nums text-xs font-semibold text-[#635BFF]">
                    0{i + 1}
                  </span>
                  <p className="mt-1.5 text-xs font-semibold text-[#18181B] sm:text-sm">
                    {stage}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* SECTION 6 — ALTERNATING FEATURE SHOWCASE */}
        <section id="features" className="mx-auto max-w-6xl space-y-20 px-4 py-16 sm:px-6 sm:py-24">
          {/* Feature 1 */}
          <motion.div {...REVEAL_PROPS} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                <Target className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#18181B]">
                Know what you actually know.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                Adaptive 8–10 question diagnostics mix multiple-choice, conceptual explanations,
                short answers, and real-world scenarios—distinguishing unanswered items from
                incorrect attempts and verifying real strengths.
              </p>
            </div>
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-xl border border-[#E8EAF0] bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:col-span-7"
            >
              <div className="flex items-center justify-between text-xs text-[#71717A]">
                <span>Question 4 of 8 · System Design</span>
                <Badge variant="primary">Scenario</Badge>
              </div>
              <p className="mt-3 text-sm font-medium text-[#18181B]">
                How would you prevent duplicate assessment grading submissions when a client
                retries a timed-out request?
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="success">Idempotency Check: Verified</Badge>
                <Badge variant="default">Competency: API Architecture</Badge>
              </div>
            </motion.div>
          </motion.div>

          {/* Feature 2 */}
          <motion.div {...REVEAL_PROPS} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              whileHover={{ y: -2 }}
              className="order-2 rounded-xl border border-[#E8EAF0] bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:order-1 lg:col-span-7"
            >
              <div className="space-y-3">
                {[
                  { skill: 'React & State Architecture', cur: 'Intermediate', req: 'Intermediate', sev: 'On Target', tone: 'success' as const },
                  { skill: 'PostgreSQL & Indexing', cur: 'Beginner', req: 'Intermediate', sev: 'Moderate Gap', tone: 'warning' as const },
                  { skill: 'Auth & Security Rules', cur: 'None', req: 'Intermediate', sev: 'Critical Gap', tone: 'error' as const },
                ].map((row) => (
                  <div
                    key={row.skill}
                    className="flex items-center justify-between rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#18181B]">{row.skill}</p>
                      <p className="text-[#71717A]">
                        Current: {row.cur} · Target: {row.req}
                      </p>
                    </div>
                    <Badge variant={row.tone}>{row.sev}</Badge>
                  </div>
                ))}
              </div>
            </motion.div>
            <div className="order-1 lg:order-2 lg:col-span-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                <BrainCircuit className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#18181B]">
                See exactly what&apos;s standing between you and your goal.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                Compare your demonstrated proficiency against role-specific competency models. Every
                gap explains why it matters, cites supporting evidence, and recommends the next step.
              </p>
            </div>
          </motion.div>

          {/* Feature 3 */}
          <motion.div {...REVEAL_PROPS} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                <Map className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#18181B]">
                Turn your ambition into a clear plan.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                3-phase weekly milestones calibrated to your available study hours—balancing theory,
                coding exercises, revision checkpoints, and project builds.
              </p>
            </div>
            <motion.div
              whileHover={{ y: -2 }}
              className="space-y-2.5 rounded-xl border border-[#E8EAF0] bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:col-span-7"
            >
              {[
                { week: 'Week 1–2', title: 'Phase 1 · Relational Schema & Security Rules', status: 'Completed' },
                { week: 'Week 3–4', title: 'Phase 2 · Type-Safe API & Error Boundaries', status: 'In Progress' },
                { week: 'Week 5–6', title: 'Phase 3 · Capstone System & Mock Interviews', status: 'Upcoming' },
              ].map((m) => (
                <div
                  key={m.title}
                  className="flex items-center justify-between rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-medium text-[#635BFF]">{m.week}</span>
                    <p className="mt-0.5 font-semibold text-[#18181B]">{m.title}</p>
                  </div>
                  <Badge variant={m.status === 'Completed' ? 'success' : m.status === 'In Progress' ? 'primary' : 'default'}>
                    {m.status}
                  </Badge>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Feature 4 */}
          <motion.div {...REVEAL_PROPS} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              whileHover={{ y: -2 }}
              className="order-2 rounded-xl border border-[#E8EAF0] bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:order-1 lg:col-span-7"
            >
              <div className="flex items-center justify-between">
                <Badge variant="primary">Intermediate · ~18 hrs</Badge>
                <Badge variant="success">Verifies 3 Skills</Badge>
              </div>
              <h4 className="mt-3 text-base font-semibold text-[#18181B]">
                Distributed Rate-Limited Webhook Processor
              </h4>
              <p className="mt-1 text-xs text-[#71717A]">
                Closes gaps in API Architecture, Idempotency Keys, and Automated Testing.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {['TypeScript', 'Cloud Functions', 'Firestore Rules'].map((t) => (
                  <Badge key={t} variant="default">
                    {t}
                  </Badge>
                ))}
              </div>
            </motion.div>
            <div className="order-1 lg:order-2 lg:col-span-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                <FolderGit2 className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#18181B]">
                Build projects that prove your skills.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                Progressive starter, intermediate, and capstone builds tailored to your missing
                competencies—with deliverables, evaluation rubrics, and Cloud Storage uploads.
              </p>
            </div>
          </motion.div>

          {/* Feature 5 */}
          <motion.div {...REVEAL_PROPS} className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#18181B]">
                See your progress. Understand your next move.
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#71717A]">
                Track verified competencies, study hours, and assessment progression over time so
                you always know where you stand and what to tackle next.
              </p>
            </div>
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-xl border border-[#E8EAF0] bg-white p-5 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:col-span-7"
            >
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                  <p className="tabular-nums text-xl font-semibold text-[#18181B]">74%</p>
                  <p className="text-[11px] text-[#71717A]">Verified Readiness</p>
                </div>
                <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                  <p className="tabular-nums text-xl font-semibold text-[#18181B]">4/6</p>
                  <p className="text-[11px] text-[#71717A]">Milestones Done</p>
                </div>
                <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                  <p className="tabular-nums text-xl font-semibold text-[#18181B]">12 hrs</p>
                  <p className="text-[11px] text-[#71717A]">Weekly Focus</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </section>

        {/* SECTION 7 — HOW IT WORKS */}
        <motion.section
          id="how-it-works"
          {...REVEAL_PROPS}
          className="border-y border-[#E8EAF0] bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
                How CareerPilot AI Works
              </h2>
              <p className="mt-2 text-sm text-[#71717A]">
                Six structured steps from initial goal-setting to verified readiness.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <motion.div
                  key={item.step}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16 }}
                  className="rounded-xl border border-[#E8EAF0] bg-[#F8F9FC] p-5 transition-colors hover:border-[#635BFF]/40"
                >
                  <span className="tabular-nums text-xs font-semibold text-[#635BFF]">
                    {item.step}
                  </span>
                  <h3 className="mt-2 text-[15px] font-semibold text-[#18181B]">{item.title}</h3>
                  <p className="mt-1 text-[13px] text-[#71717A]">{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* SECTION 8 — INTERACTIVE SUPPORTED CAREER PATHS */}
        <motion.section
          id="career-paths"
          {...REVEAL_PROPS}
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
              Supported Technology Career Paths
            </h2>
            <p className="mt-2 text-sm text-[#71717A]">
              Select any role below to inspect its required competencies and expectations.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              {FEATURED_ROLES.map((role) => {
                const active = role.slug === selectedRole.slug;
                return (
                  <button
                    key={role.slug}
                    type="button"
                    onClick={() => setSelectedRoleSlug(role.slug)}
                    className={cn(
                      'rounded-xl border p-4 text-left transition-all',
                      active
                        ? 'border-[#635BFF] bg-white shadow-[0_4px_16px_rgba(99,91,255,0.1)]'
                        : 'border-[#E8EAF0] bg-white hover:border-[#CBD5E1]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#18181B]">{role.title}</span>
                      <Badge variant={active ? 'primary' : 'default'}>
                        {role.competencies.length} skills
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#71717A]">{role.summary}</p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[0_4px_20px_rgba(16,24,40,0.05)] lg:col-span-5">
              <Badge variant="primary">Competency Blueprint</Badge>
              <h3 className="mt-3 text-lg font-semibold text-[#18181B]">{selectedRole.title}</h3>
              <p className="mt-1 text-xs text-[#71717A]">{selectedRole.summary}</p>
              <div className="mt-4 space-y-2.5">
                {selectedRole.competencies.map((c) => (
                  <div
                    key={c.skillName}
                    className="flex items-center justify-between rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#18181B]">{c.skillName}</p>
                      <p className="text-[#71717A]">{c.category}</p>
                    </div>
                    <Badge variant="default" className="capitalize">
                      {c.requiredLevel}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* SECTION 9 — PRODUCT PREVIEW SHOWCASE */}
        <motion.section
          {...REVEAL_PROPS}
          className="border-y border-[#E8EAF0] bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
              <div>
                <h2 className="text-xl font-semibold text-[#18181B]">
                  Everything in One Cohesive Workspace
                </h2>
                <p className="text-sm text-[#71717A]">
                  Readiness, skill comparisons, milestones, active builds, and next actions.
                </p>
              </div>
              <Badge variant="default">Illustrative Workspace Preview</Badge>
            </div>

            <ParallaxLayer offsetY={12} className="lg:col-span-7">
              <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_12px_36px_rgba(16,24,40,0.07)]">
                <div className="flex items-center justify-between border-b border-[#E8EAF0] bg-[#F8F9FC] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E8EAF0]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E8EAF0]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E8EAF0]" />
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    careerpilot.app/dashboard
                  </span>
                  <span className="w-10" />
                </div>
                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                  <div className="rounded-xl border border-[#E8EAF0] bg-[#F8F9FC] p-4">
                    <p className="text-xs font-medium text-[#71717A]">Where am I now?</p>
                    <p className="mt-1 tabular-nums text-2xl font-semibold text-[#18181B]">74% Ready</p>
                    <p className="mt-1 text-xs text-[#71717A]">4/6 competencies verified</p>
                  </div>
                  <div className="rounded-xl border border-[#E8EAF0] bg-[#F8F9FC] p-4">
                    <p className="text-xs font-medium text-[#71717A]">Weekly Progress</p>
                    <p className="mt-1 tabular-nums text-2xl font-semibold text-[#18181B]">9.5 / 12 hrs</p>
                    <p className="mt-1 text-xs text-[#71717A]">Logged across milestones &amp; labs</p>
                  </div>
                  <div className="ai-insight-surface rounded-xl p-4">
                    <p className="text-xs font-semibold text-[#635BFF]">Recommended Next Action</p>
                    <p className="mt-1 text-sm font-semibold text-[#18181B]">
                      Complete Security Rules Lab
                    </p>
                    <p className="mt-1 text-xs text-[#71717A]">Closes your top priority gap</p>
                  </div>
                </div>
              </div>
            </ParallaxLayer>
          </div>
        </motion.section>

        {/* SECTION 9.5 — FREQUENTLY ASKED QUESTIONS */}
        <motion.section
          {...REVEAL_PROPS}
          className="mx-auto max-w-4xl px-4 py-14 sm:px-6"
        >
          <div className="text-center">
            <Badge variant="default">FAQ</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#15162B] sm:text-3xl">
              Built for Real Engineering Growth
            </h2>
          </div>
          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-[#E6E8F2] bg-white transition-colors hover:border-[#635BFF]/30"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#15162B]"
                  >
                    <span>{item.q}</span>
                    <span className="text-xs font-bold text-[#635BFF]">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-[#E6E8F2] px-5 py-3.5 text-sm leading-relaxed text-[#646881]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* SECTION 10 — FINAL CALL TO ACTION */}
        <motion.section
          {...REVEAL_PROPS}
          className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="bg-grain-subtle relative overflow-hidden rounded-3xl bg-[#15162B] px-6 py-14 text-center text-white shadow-[0_24px_60px_-20px_rgba(21,22,43,0.55)] sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#635BFF]/30 blur-[90px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-[#22D3EE]/25 blur-[90px]" />
            <h2 className="relative text-2xl font-semibold tracking-tight sm:text-3xl">
              Your next career milestone starts here.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-sm text-[#CBD5E1]">
              Stop guessing what to learn next. Build a career journey backed by your skills,
              chosen tech stack, and verified progress.
            </p>
            <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/dashboard' : '/register'}>
                <Button size="lg">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="secondary"
                  size="lg"
                  className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </motion.section>
      </main>

      {/* SECTION 11 — FOOTER */}
      <footer className="border-t border-[#E8EAF0] bg-white py-12">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#635BFF] text-white">
                <Compass className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-[#18181B]">CareerPilot AI</span>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#71717A]">
              An evidence-based AI career development platform helping students assess technical
              skills, close role gaps, and build meaningful portfolio projects.
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#18181B]">Product</p>
            <ul className="mt-3 space-y-2 text-xs text-[#71717A]">
              <li>
                <a href="#features" className="hover:text-[#18181B]">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#18181B]">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#career-paths" className="hover:text-[#18181B]">
                  Career Paths
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#18181B]">Account &amp; Code</p>
            <ul className="mt-3 space-y-2 text-xs text-[#71717A]">
              <li>
                <Link to="/login" className="hover:text-[#18181B]">
                  Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#18181B]">
                  Create Account
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/Next-Gen-Coder-2007/Career-Pilot-AI"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#18181B]"
                >
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-6xl border-t border-[#E8EAF0] px-4 pt-6 text-xs text-[#71717A] sm:px-6">
          © {new Date().getFullYear()} CareerPilot AI. Built with React, TypeScript, Tailwind CSS,
          and Firebase.
        </div>
      </footer>
    </div>
  );
}
