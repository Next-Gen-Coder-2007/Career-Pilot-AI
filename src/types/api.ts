export type SkillLevel = 'none' | 'beginner' | 'intermediate' | 'advanced';
export type SkillSource = 'self_reported' | 'demonstrated';

export interface ApiError {
  code:
    | 'UNAUTHORIZED'
    | 'VALIDATION_ERROR'
    | 'NOT_FOUND'
    | 'AI_GENERATION_FAILED'
    | 'RATE_LIMITED'
    | 'INTERNAL_ERROR';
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
