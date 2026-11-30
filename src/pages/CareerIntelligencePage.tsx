import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Award, BrainCircuit, Flame, Layers, Sparkles } from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useCareerPilot } from '@/context/CareerPilotContext';
import { analyzeCareerIntelligence } from '@/services/career-intelligence.service';
import type { AnalyzeCareerFitResponse } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { SkillGapChart } from '@/components/charts/SkillGapChart';
import { SkillComparisonPanel } from '@/components/features/career/SkillComparisonPanel';

export function CareerIntelligencePage() {
  const navigate = useNavigate();
  const { role, skillGaps, readiness } = useCareerPilot();

  const [analysis, setAnalysis] = useState<AnalyzeCareerFitResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRunAnalysis = async () => {
    setLoading(true);
    const res = await analyzeCareerIntelligence();
    setLoading(false);

    if (!res.success || !res.data) {
      notify.error(res.error?.message ?? 'Unable to generate career intelligence.');
      return;
    }

    setAnalysis(res.data);
    notify.success('Career intelligence analysis updated');
  };

  const criticalCount = skillGaps.filter((g) => g.gapSeverity === 'critical').length;
  const moderateCount = skillGaps.filter((g) => g.gapSeverity === 'moderate').length;
  const readyCount = skillGaps.filter((g) => g.gapSeverity === 'none').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#15162B]">
            Career Intelligence &amp; Skill Gaps
          </h2>
          <p className="mt-1 text-sm text-[#646881]">
            Explainable competency analysis for{' '}
            <span className="font-medium text-[#15162B]">{role.title}</span> ({readiness.overallScore}% verified readiness).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/assessment')}>
            Verify Skills
          </Button>
          <Button size="sm" onClick={handleRunAnalysis} isLoading={loading}>
            <BrainCircuit className="h-4 w-4" />
            {analysis ? 'Refresh AI Insights' : 'Generate AI Career Insights'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Role Readiness"
          value={readiness.overallScore}
          suffix="%"
          tone="indigo"
          icon={Award}
          onClick={() => navigate('/assessment')}
        />
        <StatCard
          label="Benchmarks Met"
          value={readyCount}
          suffix={`/${skillGaps.length}`}
          tone="emerald"
          icon={Layers}
        />
        <StatCard
          label="Critical Gaps"
          value={criticalCount}
          tone="rose"
          icon={Flame}
        />
        <StatCard
          label="Moderate Gaps"
          value={moderateCount}
          tone="amber"
          icon={BrainCircuit}
        />
      </div>

      <SkillGapChart skillGaps={skillGaps} roleTitle={role.title} />

      <SkillComparisonPanel skillGaps={skillGaps} roleTitle={role.title} />

      {analysis?.insights ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Existing Strengths</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#71717A]">
                  {analysis.insights.strengths.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Critical Weaknesses</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#71717A]">
                  {analysis.insights.criticalWeaknesses.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Missing Competencies</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#71717A]">
                  {analysis.insights.missingCompetencies.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Suggested Preparation Sequence</CardTitle>
              <CardDescription>
                Ordered by competency weight, dependencies, and your available timeline
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysis.insights.preparationSequence.map((step) => (
                <div
                  key={step.step}
                  className="flex items-start gap-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3.5"
                >
                  <Badge variant="primary" className="tabular-nums shrink-0">
                    Step {step.step}
                  </Badge>
                  <div>
                    <p className="text-sm font-semibold text-[#18181B]">{step.focus}</p>
                    <p className="mt-0.5 text-[13px] text-[#71717A]">{step.rationale}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Generate your explainable AI career insights"
          description="Synthesize your profile, assessment evidence, and project history into priority skills and a tailored preparation sequence."
          actionLabel="Generate AI Career Insights"
          onAction={handleRunAnalysis}
        />
      )}

      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => navigate('/roadmap')}>
          Open Learning Roadmap <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
