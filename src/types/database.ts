import type {
  AssessmentAnswerInput,
  AssessmentQuestion,
  QuestionEvaluation,
  RoadmapMilestoneDTO,
  SkillLevel,
  SkillSource,
} from './api';

export type EducationLevel = 'high_school' | 'undergraduate' | 'graduate' | 'bootcamp' | 'self_taught';
export type ExperienceLevel = 'student' | 'beginner' | 'intermediate';
export type DemandLevel = 'high' | 'very_high' | 'emerging';
export type AssessmentStatus = 'in_progress' | 'completed';
export type MilestoneStatus = 'not_started' | 'in_progress' | 'completed';
export type ProjectDifficulty = 'starter' | 'intermediate' | 'capstone';
export type ProjectStatus = 'saved' | 'in_progress' | 'completed';
export type InterviewFocusArea = 'technical' | 'system_design' | 'behavioral';
export type StudyActivityType = 'milestone' | 'project' | 'assessment' | 'interview';

export interface RoleCompetency {
  skillName: string;
  category: string;
  requiredLevel: Exclude<SkillLevel, 'none'>;
  weight: number;
  tier?: 'required' | 'supporting';
  whyItMatters?: string;
  practicalEvidence?: string;
}

/** Firestore: users/{userId} */
export interface ProfileRow {
  uid: string;
  id: string;
  email: string | null;
  full_name: string;
  education_level: string | null;
  college_university: string | null;
  academic_year: string | null;
  career_domain: string | null;
  experience_level: ExperienceLevel;
  target_role_slug: string | null;
  custom_target_role: string | null;
  weekly_hours: number;
  target_timeline: string | null;
  programming_languages: string[];
  target_tech_stack?: string[];
  learning_preferences: string[];
  interests: string[];
  readiness_score: number;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Firestore: users/{userId}/skills/{skillId} */
export interface UserSkillDoc {
  id: string;
  skillName: string;
  category: string;
  level: SkillLevel;
  source: SkillSource;
  confidenceScore: number;
  lastVerifiedAt: string | null;
  updatedAt: string;
}

/** Firestore: users/{userId}/assessments/{assessmentId} */
export interface AssessmentDoc {
  id: string;
  roleSlug: string;
  status: AssessmentStatus;
  questions: Array<AssessmentQuestion & { correctAnswer?: string; evaluationCriteria?: string; explanation?: string }>;
  answers: AssessmentAnswerInput[];
  overallScore: number | null;
  proficiencyLevel?: 'Beginner' | 'Developing' | 'Intermediate' | 'Advanced';
  strengths?: string[];
  weaknesses?: string[];
  improvementTopics?: string[];
  questionEvaluations?: QuestionEvaluation[];
  feedbackSummary: string | null;
  createdAt: string;
  completedAt: string | null;
}

/** Firestore: users/{userId}/roadmaps/{roadmapId} */
export interface RoadmapDoc {
  id: string;
  roleSlug: string;
  title: string;
  totalEstimatedWeeks: number;
  isActive: boolean;
  milestones: RoadmapMilestoneDTO[];
  createdAt: string;
  updatedAt: string;
}

/** Firestore: users/{userId}/projects/{projectId} */
export interface PortfolioProjectRow {
  id: string;
  user_id: string;
  role_slug: string;
  title: string;
  difficulty: ProjectDifficulty;
  problem_statement: string;
  why_relevant: string | null;
  estimated_hours: number;
  tech_stack: string[];
  target_skills: string[];
  core_features: string[];
  advanced_features: string[];
  expected_outcome: string | null;
  deliverables: string[];
  evaluation_criteria: string[];
  architecture_overview?: string | null;
  implementation_steps?: string[];
  completed_items?: string[];
  build_notes?: string | null;
  status: ProjectStatus;
  repo_url: string | null;
  demo_url?: string | null;
  is_custom?: boolean;
  attachment_url?: string | null;
  created_at: string;
  updated_at?: string;
}

/** Firestore: users/{userId}/progress/{progressId} */
export interface StudyLogRow {
  id: string;
  user_id: string;
  hours_logged: number;
  activity_type: StudyActivityType;
  note: string | null;
  logged_at: string;
}
