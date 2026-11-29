import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface JourneyStage {
  key: string;
  label: string;
  to: string;
  completed: boolean;
  active: boolean;
}

export interface CareerJourneyStepperProps {
  hasProfile: boolean;
  completedAssessments: number;
  hasSkillGaps: boolean;
  hasRoadmap: boolean;
  completedProjects: number;
  readinessScore: number;
}

export function CareerJourneyStepper({
  hasProfile,
  completedAssessments,
  hasSkillGaps,
  hasRoadmap,
  completedProjects,
  readinessScore,
}: CareerJourneyStepperProps) {
  const navigate = useNavigate();

  const stages: JourneyStage[] = [
    {
      key: 'profile',
      label: 'Current Profile',
      to: '/onboarding',
      completed: hasProfile,
      active: !hasProfile,
    },
    {
      key: 'assessment',
      label: 'Skill Assessment',
      to: '/assessment',
      completed: completedAssessments >= 1,
      active: hasProfile && completedAssessments === 0,
    },
    {
      key: 'gaps',
      label: 'Skill Gaps',
      to: '/skill-gaps',
      completed: hasSkillGaps && completedAssessments >= 1,
      active: completedAssessments >= 1 && !hasRoadmap,
    },
    {
      key: 'roadmap',
      label: 'Learning Roadmap',
      to: '/roadmap',
      completed: hasRoadmap,
      active: hasRoadmap && completedProjects === 0,
    },
    {
      key: 'projects',
      label: 'Practical Projects',
      to: '/projects',
      completed: completedProjects >= 1,
      active: hasRoadmap && completedProjects === 0,
    },
    {
      key: 'reassess',
      label: 'Updated Assessment',
      to: '/assessment',
      completed: completedAssessments >= 2,
      active: completedProjects >= 1 && completedAssessments < 2,
    },
    {
      key: 'readiness',
      label: 'Career Readiness',
      to: '/skill-gaps',
      completed: readinessScore >= 75 && completedAssessments >= 1,
      active: false,
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Career Journey</CardTitle>
        <CardDescription>
          Connected progression from your initial profile to verified career readiness
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {stages.map((stage, idx) => (
            <button
              key={stage.key}
              type="button"
              onClick={() => navigate(stage.to)}
              className={cn(
                'flex flex-col items-start justify-between gap-2 rounded-lg border p-3 text-left transition-colors hover:border-[#635BFF]/50',
                stage.completed
                  ? 'border-[#16A34A]/30 bg-[#16A34A]/[0.04]'
                  : stage.active
                    ? 'border-[#635BFF] bg-[#635BFF]/[0.06]'
                    : 'border-[#E8EAF0] bg-[#F8F9FC]/60'
              )}
            >
              <div className="flex w-full items-center justify-between">
                <span className="tabular-nums text-[11px] font-medium text-[#71717A]">
                  0{idx + 1}
                </span>
                {stage.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                ) : (
                  <Circle
                    className={cn(
                      'h-3.5 w-3.5',
                      stage.active ? 'text-[#635BFF]' : 'text-[#71717A]/50'
                    )}
                  />
                )}
              </div>
              <span className="text-xs font-semibold leading-tight text-[#18181B]">
                {stage.label}
              </span>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
