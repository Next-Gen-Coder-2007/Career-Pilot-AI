import type { SkillGapItem, SkillLevel, UserSkill } from '@/types/api';
import type {
  CareerRoleDefinition,
  ReadinessBreakdown,
  SupportedRoleSlug,
} from '@/types/career';

export const SKILL_LEVEL_NUMERIC: Record<SkillLevel, number> = {
  none: 0,
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

export const CAREER_ROLES: CareerRoleDefinition[] = [
  {
    slug: 'full-stack-developer',
    title: 'Full Stack Developer',
    summary: 'Designs and ships end-to-end web applications across React frontends, APIs, and relational databases.',
    demandLevel: 'very_high',
    competencies: [
      { skillName: 'TypeScript', category: 'Language', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'React', category: 'Frontend', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'REST & API Design', category: 'Backend', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'PostgreSQL & SQL', category: 'Database', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Authentication & Security', category: 'Security', requiredLevel: 'beginner', weight: 0.9 },
      { skillName: 'Testing & CI/CD', category: 'Engineering', requiredLevel: 'beginner', weight: 0.8 },
    ],
  },
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    summary: 'Builds accessible, responsive, high-performance user interfaces and design systems.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'TypeScript', category: 'Language', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'React', category: 'Frontend', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'CSS & Tailwind', category: 'Styling', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Web Accessibility', category: 'UX', requiredLevel: 'intermediate', weight: 0.9 },
      { skillName: 'State & Data Fetching', category: 'Architecture', requiredLevel: 'intermediate', weight: 1.0 },
    ],
  },
  {
    slug: 'backend-developer',
    title: 'Backend Developer',
    summary: 'Architects scalable APIs, data models, authentication flows, and distributed backend services.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'API Architecture', category: 'Backend', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'PostgreSQL & SQL', category: 'Database', requiredLevel: 'advanced', weight: 1.2 },
      { skillName: 'Authentication & Security', category: 'Security', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Caching & Queues', category: 'Systems', requiredLevel: 'intermediate', weight: 0.9 },
      { skillName: 'Automated Testing', category: 'Engineering', requiredLevel: 'intermediate', weight: 0.9 },
    ],
  },
  {
    slug: 'ai-ml-engineer',
    title: 'AI/ML Engineer',
    summary: 'Builds production ML pipelines, LLM integrations, structured evaluation harnesses, and inference APIs.',
    demandLevel: 'very_high',
    competencies: [
      { skillName: 'Python', category: 'Language', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'LLM & Prompt Engineering', category: 'AI', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Machine Learning Fundamentals', category: 'ML', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Vector Search & RAG', category: 'AI', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Model Evaluation', category: 'Engineering', requiredLevel: 'intermediate', weight: 1.0 },
    ],
  },
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    summary: 'Transforms raw operational data into clear SQL queries, KPI dashboards, and business recommendations.',
    demandLevel: 'high',
    competencies: [
      {
        skillName: 'SQL & Relational Querying',
        category: 'Database',
        requiredLevel: 'advanced',
        weight: 1.3,
        tier: 'required',
        whyItMatters: 'SQL is the primary tool for extracting, joining, and aggregating business metrics.',
        practicalEvidence: 'Complex multi-table analytical queries using CTEs and window functions.',
      },
      {
        skillName: 'Data Visualization & Dashboards',
        category: 'Analytics',
        requiredLevel: 'intermediate',
        weight: 1.2,
        tier: 'required',
        whyItMatters: 'Stakeholders rely on clear, accurate charts to make product and revenue decisions.',
        practicalEvidence: 'Interactive dashboard with KPI definitions and anomaly callouts.',
      },
      {
        skillName: 'Statistics & A/B Testing',
        category: 'Math',
        requiredLevel: 'intermediate',
        weight: 1.1,
        tier: 'required',
        whyItMatters: 'Prevents false conclusions from noisy samples or biased cohorts.',
        practicalEvidence: 'Documented hypothesis test with confidence intervals and sample sizing.',
      },
      {
        skillName: 'Python or Excel Modeling',
        category: 'Tooling',
        requiredLevel: 'intermediate',
        weight: 0.9,
        tier: 'supporting',
        whyItMatters: 'Automates repeatable data cleaning and cohort calculations.',
        practicalEvidence: 'Reproducible notebook cleaning and summarizing a real dataset.',
      },
    ],
  },
  {
    slug: 'data-scientist',
    title: 'Data Scientist',
    summary: 'Extracts actionable insights through statistical modeling, experimentation, and predictive analytics.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'Python', category: 'Language', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Statistics & Probability', category: 'Math', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'SQL & Data Wrangling', category: 'Data', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Machine Learning Fundamentals', category: 'ML', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Data Visualization', category: 'Communication', requiredLevel: 'intermediate', weight: 0.9 },
    ],
  },
  {
    slug: 'data-engineer',
    title: 'Data Engineer',
    summary: 'Designs reliable ETL/ELT pipelines, data warehouses, and batch/streaming data infrastructure.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'SQL & Data Modeling', category: 'Database', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'Python', category: 'Language', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'ETL & Orchestration', category: 'Data', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Cloud Storage & Warehouses', category: 'Cloud', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Data Quality Testing', category: 'Engineering', requiredLevel: 'beginner', weight: 0.8 },
    ],
  },
  {
    slug: 'cloud-engineer',
    title: 'Cloud Engineer',
    summary: 'Provisions resilient cloud infrastructure, IAM security, networking, and serverless workloads.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'Cloud Architecture', category: 'Cloud', requiredLevel: 'intermediate', weight: 1.3 },
      { skillName: 'Linux & Networking', category: 'Systems', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Infrastructure as Code', category: 'Automation', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'IAM & Cloud Security', category: 'Security', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Observability', category: 'Operations', requiredLevel: 'beginner', weight: 0.9 },
    ],
  },
  {
    slug: 'devops-engineer',
    title: 'DevOps Engineer',
    summary: 'Automates CI/CD pipelines, container orchestration, release reliability, and incident response.',
    demandLevel: 'high',
    competencies: [
      { skillName: 'CI/CD Pipelines', category: 'Automation', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'Containers & Kubernetes', category: 'Infrastructure', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Linux & Scripting', category: 'Systems', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Infrastructure as Code', category: 'Automation', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Monitoring & SLOs', category: 'Reliability', requiredLevel: 'intermediate', weight: 0.9 },
    ],
  },
  {
    slug: 'cybersecurity-engineer',
    title: 'Cybersecurity Engineer',
    summary: 'Secures applications, networks, and cloud environments through threat modeling and defensive controls.',
    demandLevel: 'very_high',
    competencies: [
      { skillName: 'Application Security (OWASP)', category: 'Security', requiredLevel: 'advanced', weight: 1.3 },
      { skillName: 'Networking & Protocols', category: 'Systems', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'Identity & Access Management', category: 'Security', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Vulnerability Assessment', category: 'Operations', requiredLevel: 'intermediate', weight: 1.0 },
      { skillName: 'Incident Response', category: 'Operations', requiredLevel: 'beginner', weight: 0.9 },
    ],
  },
  {
    slug: 'software-engineer',
    title: 'Software Engineer',
    summary: 'Solves core engineering problems with strong data structures, system design, and clean maintainable code.',
    demandLevel: 'very_high',
    competencies: [
      { skillName: 'Data Structures & Algorithms', category: 'CS Core', requiredLevel: 'intermediate', weight: 1.3 },
      { skillName: 'TypeScript or Python', category: 'Language', requiredLevel: 'intermediate', weight: 1.2 },
      { skillName: 'System Design', category: 'Architecture', requiredLevel: 'intermediate', weight: 1.1 },
      { skillName: 'Git & Code Review', category: 'Engineering', requiredLevel: 'intermediate', weight: 0.9 },
      { skillName: 'Automated Testing', category: 'Engineering', requiredLevel: 'intermediate', weight: 1.0 },
    ],
  },
];

export function getRoleBySlug(slug: SupportedRoleSlug): CareerRoleDefinition {
  return CAREER_ROLES.find((r) => r.slug === slug) ?? CAREER_ROLES[0];
}

export function computeSkillGaps(
  role: CareerRoleDefinition,
  userSkills: UserSkill[]
): SkillGapItem[] {
  return role.competencies.map((comp) => {
    const matched = userSkills.find(
      (s) => s.skillName.toLowerCase() === comp.skillName.toLowerCase()
    );
    const currentLevel: SkillLevel = matched?.level ?? 'none';
    const source = matched?.source ?? 'self_reported';

    const reqNum = SKILL_LEVEL_NUMERIC[comp.requiredLevel];
    const curNum = SKILL_LEVEL_NUMERIC[currentLevel];
    const diff = reqNum - curNum;

    let gapSeverity: SkillGapItem['gapSeverity'] = 'none';
    if (diff <= 0) {
      gapSeverity = source === 'demonstrated' ? 'none' : 'minor';
    } else if (diff === 1) {
      gapSeverity = comp.weight >= 1.1 ? 'moderate' : 'minor';
    } else {
      gapSeverity = 'critical';
    }

    const whyItMatters =
      comp.whyItMatters ??
      `${comp.skillName} (${comp.category}) is a core ${role.title} competency weighted at ${comp.weight.toFixed(1)}x.`;

    const evidenceExplanation = matched
      ? source === 'demonstrated'
        ? `Verified via assessment/project at ${currentLevel} level (${matched.confidenceScore}% confidence).`
        : `Self-reported at ${currentLevel} level — take a diagnostic check or complete a project to verify.`
      : 'No assessment or self-reported evidence recorded yet.';

    const recommendedAction =
      gapSeverity === 'none'
        ? `Maintain proficiency and showcase ${comp.practicalEvidence ?? comp.skillName} in your portfolio.`
        : gapSeverity === 'minor' && source === 'self_reported' && diff <= 0
          ? `Verify your ${comp.skillName} proficiency via the Adaptive Assessment.`
          : `Advance ${comp.skillName} from ${currentLevel} to ${comp.requiredLevel}${comp.practicalEvidence ? ` by building: ${comp.practicalEvidence}` : '.'}`;

    return {
      skillName: comp.skillName,
      category: comp.category,
      tier: comp.tier ?? (comp.weight >= 1.1 ? 'required' : 'supporting'),
      requiredLevel: comp.requiredLevel,
      currentLevel,
      source,
      gapSeverity,
      whyItMatters,
      recommendedAction,
      evidenceExplanation,
    };
  });
}

export function computeReadiness(
  role: CareerRoleDefinition,
  userSkills: UserSkill[]
): ReadinessBreakdown {
  let totalWeight = 0;
  let weightedScore = 0;
  let demonstratedWeight = 0;
  let selfReportedWeight = 0;
  let metCompetencies = 0;

  for (const comp of role.competencies) {
    totalWeight += comp.weight;
    const matched = userSkills.find(
      (s) => s.skillName.toLowerCase() === comp.skillName.toLowerCase()
    );
    if (!matched || matched.level === 'none') continue;

    const reqNum = SKILL_LEVEL_NUMERIC[comp.requiredLevel];
    const curNum = SKILL_LEVEL_NUMERIC[matched.level];
    const ratio = Math.min(1, curNum / reqNum);
    const evidenceMultiplier = matched.source === 'demonstrated' ? 1.0 : 0.5;

    weightedScore += comp.weight * ratio * evidenceMultiplier;
    if (matched.source === 'demonstrated') {
      demonstratedWeight += comp.weight * ratio;
    } else {
      selfReportedWeight += comp.weight * ratio * 0.5;
    }

    if (curNum >= reqNum && matched.source === 'demonstrated') {
      metCompetencies += 1;
    }
  }

  return {
    overallScore: totalWeight > 0 ? Math.round((weightedScore / totalWeight) * 100) : 0,
    demonstratedScore: totalWeight > 0 ? Math.round((demonstratedWeight / totalWeight) * 100) : 0,
    selfReportedScore: totalWeight > 0 ? Math.round((selfReportedWeight / totalWeight) * 100) : 0,
    metCompetencies,
    totalCompetencies: role.competencies.length,
  };
}
