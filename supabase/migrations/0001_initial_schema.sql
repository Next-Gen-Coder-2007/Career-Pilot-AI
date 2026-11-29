-- CareerPilot AI — Initial PostgreSQL Schema & Row Level Security

-- 1. Career Roles Catalog (publicly readable)
CREATE TABLE IF NOT EXISTS public.career_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  demand_level text NOT NULL DEFAULT 'high',
  competencies jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. User Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  education_level text,
  experience_level text NOT NULL DEFAULT 'student',
  target_role_slug text REFERENCES public.career_roles(slug),
  weekly_hours integer NOT NULL DEFAULT 10 CHECK (weekly_hours BETWEEN 1 AND 80),
  interests text[] NOT NULL DEFAULT '{}',
  readiness_score integer NOT NULL DEFAULT 0 CHECK (readiness_score BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. User Skills (distinguishes self_reported vs demonstrated)
CREATE TABLE IF NOT EXISTS public.user_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  level text NOT NULL CHECK (level IN ('none', 'beginner', 'intermediate', 'advanced')),
  source text NOT NULL CHECK (source IN ('self_reported', 'demonstrated')),
  confidence_score integer NOT NULL DEFAULT 50 CHECK (confidence_score BETWEEN 0 AND 100),
  last_verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, skill_name)
);

-- 4. Assessments
CREATE TABLE IF NOT EXISTS public.assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_slug text NOT NULL REFERENCES public.career_roles(slug),
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  questions jsonb NOT NULL DEFAULT '[]',
  answers jsonb NOT NULL DEFAULT '[]',
  overall_score integer CHECK (overall_score BETWEEN 0 AND 100),
  skill_gaps jsonb NOT NULL DEFAULT '[]',
  feedback_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

-- 5. Roadmaps & Milestones
CREATE TABLE IF NOT EXISTS public.roadmaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_slug text NOT NULL REFERENCES public.career_roles(slug),
  title text NOT NULL,
  total_estimated_weeks integer NOT NULL DEFAULT 8,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_index integer NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  target_skill text NOT NULL,
  estimated_hours integer NOT NULL DEFAULT 5,
  resources jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  completed_at timestamptz
);

-- 6. Portfolio Projects
CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_slug text NOT NULL REFERENCES public.career_roles(slug),
  title text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('starter', 'intermediate', 'capstone')),
  problem_statement text NOT NULL,
  target_skills text[] NOT NULL DEFAULT '{}',
  deliverables text[] NOT NULL DEFAULT '{}',
  evaluation_criteria text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'in_progress', 'completed')),
  repo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Interview Sessions
CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_slug text NOT NULL REFERENCES public.career_roles(slug),
  focus_area text NOT NULL CHECK (focus_area IN ('technical', 'system_design', 'behavioral')),
  questions jsonb NOT NULL DEFAULT '[]',
  evaluations jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_skills_user_id ON public.user_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_assessments_user_id ON public.assessments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_roadmaps_user_active ON public.roadmaps(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_milestones_roadmap_order ON public.roadmap_milestones(roadmap_id, order_index);
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.portfolio_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_interviews_user_id ON public.interview_sessions(user_id, created_at DESC);

-- Enable Row Level Security on all tables
ALTER TABLE public.career_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "career_roles_select_all" ON public.career_roles
  FOR SELECT USING (true);

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "user_skills_own_all" ON public.user_skills
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "assessments_own_all" ON public.assessments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "roadmaps_own_all" ON public.roadmaps
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "milestones_own_all" ON public.roadmap_milestones
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "projects_own_all" ON public.portfolio_projects
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "interviews_own_all" ON public.interview_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Auth trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
