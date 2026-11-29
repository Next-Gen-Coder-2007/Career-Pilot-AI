import type { DemandLevel, RoleCompetency } from './database';
import type { SkillLevel, SkillSource } from './api';

export type SupportedRoleSlug =
  | 'full-stack-developer'
  | 'frontend-developer'
  | 'backend-developer'
  | 'ai-ml-engineer'
  | 'data-analyst'
  | 'data-scientist'
  | 'data-engineer'
  | 'cloud-engineer'
  | 'devops-engineer'
  | 'cybersecurity-engineer'
  | 'software-engineer';

export interface CareerRoleDefinition {
  slug: SupportedRoleSlug;
  title: string;
  summary: string;
  demandLevel: DemandLevel;
  competencies: RoleCompetency[];
}

export interface ReadinessBreakdown {
  overallScore: number;
  demonstratedScore: number;
  selfReportedScore: number;
  metCompetencies: number;
  totalCompetencies: number;
}

export interface SkillComparisonItem {
  skillName: string;
  category: string;
  requiredLevel: Exclude<SkillLevel, 'none'>;
  currentLevel: SkillLevel;
  source: SkillSource;
  weight: number;
}
