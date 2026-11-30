import type {
  DemandLevel,
  ExperienceLevel,
  InterviewFocusArea,
  MilestoneStatus,
  ProjectDifficulty,
  ProjectStatus,
} from './database';

export type SkillLevel = 'none' | 'beginner' | 'intermediate' | 'advanced';
export type SkillSource = 'self_reported' | 'demonstrated';

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'AI_GENERATION_FAILED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
}

export interface UserSkill {
  skillId: string;
  skillName: string;
  category: string;
  level: SkillLevel;
  source: SkillSource;
  confidenceScore: number;
  lastVerifiedAt: string | null;
}

export interface CareerRoleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  demandLevel: DemandLevel;
  coreSkills: string[];
}

// 1. analyze-career-fit
export interface AnalyzeCareerFitRequest {
  experienceLevel: ExperienceLevel;
  interests: string[];
  selfReportedSkills: Array<{ skillName: string; level: SkillLevel }>;
  weeklyHoursAvailable: number;
}

export interface CareerFitRecommendation {
  roleSlug: string;
  roleTitle: string;
  fitScore: number;
  rationale: string;
  matchingSkills: string[];
  keyGaps: string[];
}

// 2. evaluate-assessment
export type EvaluateAssessmentRequest =
  | {
      mode: 'generate';
      targetRoleSlug: string;
      focusSkills?: string[];
    }
  | {
      mode: 'grade';
      assessmentId: string;
      answers: Array<{
        questionId: string;
        selectedOption?: string;
        shortAnswer?: string;
      }>;
    };

export type AssessmentQuestionType =
  | 'multiple_choice'
  | 'conceptual'
  | 'short_answer'
  | 'scenario';

export type AssessmentMode = 'quick_sprint' | 'standard' | 'deep_dive';

export type AssessmentDifficultyTarget =
  | 'adaptive'
  | 'beginner'
  | 'intermediate'
  | 'advanced';

export type ProficiencyTier = 'Beginner' | 'Developing' | 'Intermediate' | 'Advanced';

export interface AssessmentQuestion {
  id: string;
  skillName: string;
  skillCategory?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  type: AssessmentQuestionType;
  prompt: string;
  options?: string[];
  codeSnippet?: string;
  estimatedSeconds?: number;
  hint?: string;
}

export interface AssessmentAnswerInput {
  questionId: string;
  selectedOption?: string;
  shortAnswer?: string;
}

export interface QuestionEvaluation {
  questionId: string;
  skillName: string;
  status: 'correct' | 'partial' | 'incorrect' | 'unanswered';
  score: number;
  proficiencyLevel: ProficiencyTier;
  submittedAnswer?: string;
  correctAnswer?: string;
  aiFeedback: string;
  explanation: string;
}

export interface SkillGapItem {
  skillName: string;
  category?: string;
  tier?: 'required' | 'supporting';
  requiredLevel: SkillLevel;
  currentLevel: SkillLevel;
  source: SkillSource;
  gapSeverity: 'none' | 'minor' | 'moderate' | 'critical';
  whyItMatters?: string;
  recommendedAction?: string;
  evidenceExplanation?: string;
}

export interface CareerInsightsDTO {
  strengths: string[];
  criticalWeaknesses: string[];
  missingCompetencies: string[];
  prioritySkills: Array<{ skillName: string; reason: string }>;
  preparationSequence: Array<{ step: number; focus: string; rationale: string }>;
}

export interface AnalyzeCareerFitResponse {
  recommendations: CareerFitRecommendation[];
  insights?: CareerInsightsDTO;
}
export interface EvaluateAssessmentResponse {
  assessmentId: string;
  status: 'in_progress' | 'completed';
  mode?: AssessmentMode;
  questions?: AssessmentQuestion[];
  answers?: AssessmentAnswerInput[];
  overallScore?: number;
  readinessScore?: number;
  proficiencyLevel?: ProficiencyTier;
  strengths?: string[];
  weaknesses?: string[];
  improvementTopics?: string[];
  skillGaps?: SkillGapItem[];
  feedbackSummary?: string;
  questionEvaluations?: QuestionEvaluation[];
  completedAt?: string;
}

// 3. generate-roadmap
export interface GenerateRoadmapRequest {
  targetRoleSlug: string;
  weeklyHours: number;
  forceRegenerate?: boolean;
}

export interface RoadmapResource {
  title: string;
  type: 'docs' | 'course' | 'practice';
  url?: string;
}

export interface RoadmapTaskDTO {
  id: string;
  title: string;
  type: 'theory' | 'coding' | 'practice' | 'revision' | 'project';
  completed: boolean;
}

export interface RoadmapMilestoneDTO {
  id: string;
  orderIndex: number;
  phaseName?: string;
  weekLabel?: string;
  title: string;
  description: string;
  targetSkill: string;
  estimatedHours: number;
  learningObjectives?: string[];
  tasks?: RoadmapTaskDTO[];
  practicalExercises?: string[];
  completionCriteria?: string;
  expectedOutcome?: string;
  resources: RoadmapResource[];
  status: MilestoneStatus;
}

export interface GenerateRoadmapResponse {
  roadmapId: string;
  targetRoleSlug: string;
  totalEstimatedWeeks: number;
  milestones: RoadmapMilestoneDTO[];
}

// 4. recommend-projects
export interface RecommendProjectsRequest {
  targetRoleSlug: string;
  difficulty?: ProjectDifficulty;
  forceRegenerate?: boolean;
}

export interface ProjectRecommendationDTO {
  id: string;
  title: string;
  difficulty: ProjectDifficulty;
  problemStatement: string;
  whyRelevant?: string;
  estimatedHours?: number;
  techStack?: string[];
  targetSkills: string[];
  coreFeatures?: string[];
  advancedFeatures?: string[];
  expectedOutcome?: string;
  deliverables: string[];
  evaluationCriteria: string[];
  architectureOverview?: string;
  implementationSteps?: string[];
  completedItems?: string[];
  buildNotes?: string;
  status: ProjectStatus;
  repoUrl?: string | null;
  demoUrl?: string | null;
  isCustom?: boolean;
}

export interface RecommendProjectsResponse {
  projects: ProjectRecommendationDTO[];
}

// 5. generate-interview-prep
export type InterviewPrepRequest =
  | {
      mode: 'generate';
      targetRoleSlug: string;
      focusArea: InterviewFocusArea;
    }
  | {
      mode: 'evaluate';
      sessionId: string;
      questionId: string;
      userAnswer: string;
    };

export interface InterviewQuestionDTO {
  id: string;
  topic: string;
  difficulty: 'junior' | 'mid';
  question: string;
  keyPointsExpected: string[];
}

export interface InterviewEvaluationDTO {
  score: number;
  strengths: string[];
  improvements: string[];
  modelAnswerOutline: string;
}

export interface InterviewPrepResponse {
  sessionId: string;
  questions?: InterviewQuestionDTO[];
  evaluation?: InterviewEvaluationDTO;
}
