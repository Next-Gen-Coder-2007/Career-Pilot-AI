import { useMemo, useState } from 'react';
import { Info, ShieldCheck } from 'lucide-react';
import type { SkillGapItem } from '@/types/api';
import { SKILL_LEVEL_NUMERIC } from '@/lib/career-data';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface SkillComparisonPanelProps {
  skillGaps: SkillGapItem[];
  roleTitle: string;
}

export function SkillComparisonPanel({ skillGaps, roleTitle }: SkillComparisonPanelProps) {
  const [tierFilter, setTierFilter] = useState<'all' | 'required' | 'supporting'>('all');

  const filteredGaps = useMemo(() => {
    if (tierFilter === 'all') return skillGaps;
    return skillGaps.filter((g) => (g.tier ?? 'required') === tierFilter);
  }, [skillGaps, tierFilter]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Explainable Skill Comparison</CardTitle>
          <CardDescription>
            Current vs. {roleTitle} target proficiency with supporting evidence and next actions
          </CardDescription>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-1">
          {(['all', 'required', 'supporting'] as const).map((tier) => (
            <Button
              key={tier}
              size="sm"
              variant={tierFilter === tier ? 'secondary' : 'ghost'}
              className="h-7 px-2.5 text-xs capitalize"
              onClick={() => setTierFilter(tier)}
            >
              {tier}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {filteredGaps.map((gap) => {
          const curPct = (SKILL_LEVEL_NUMERIC[gap.currentLevel] / 3) * 100;
          const reqPct = (SKILL_LEVEL_NUMERIC[gap.requiredLevel] / 3) * 100;

          return (
            <div
              key={gap.skillName}
              className="space-y-3 rounded-xl border border-[#E8EAF0] bg-[#F8F9FC]/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#18181B]">
                    {gap.skillName}
                  </span>
                  {gap.category && <Badge variant="default">{gap.category}</Badge>}
                  <Badge variant={gap.tier === 'supporting' ? 'default' : 'primary'} className="capitalize">
                    {gap.tier ?? 'required'}
                  </Badge>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={gap.source === 'demonstrated' ? 'success' : 'warning'}>
                    {gap.source === 'demonstrated' ? 'Demonstrated' : 'Self-reported'}
                  </Badge>
                  <Badge
                    variant={
                      gap.gapSeverity === 'none'
                        ? 'success'
                        : gap.gapSeverity === 'critical'
                          ? 'error'
                          : gap.gapSeverity === 'moderate'
                            ? 'warning'
                            : 'default'
                    }
                    className="capitalize"
                  >
                    {gap.gapSeverity === 'none' ? 'On Target' : `${gap.gapSeverity} gap`}
                  </Badge>
                </div>
              </div>

              {/* Dual Proficiency Bar: Current vs Target */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#71717A]">
                  <span>
                    Current: <strong className="capitalize text-[#18181B]">{gap.currentLevel}</strong>
                  </span>
                  <span>
                    Target: <strong className="capitalize text-[#18181B]">{gap.requiredLevel}</strong>
                  </span>
                </div>
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#E8EAF0]">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#94A3B8]/40"
                    style={{ width: `${reqPct}%` }}
                    title={`Target: ${gap.requiredLevel}`}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#635BFF] transition-all duration-300"
                    style={{ width: `${curPct}%` }}
                    title={`Current: ${gap.currentLevel}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 text-[13px] md:grid-cols-2">
                <div className="flex items-start gap-2 text-[#71717A]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#635BFF]" />
                  <span>
                    <strong className="text-[#18181B]">Why it matters: </strong>
                    {gap.whyItMatters}
                  </span>
                </div>
                <div className="flex items-start gap-2 text-[#71717A]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                  <span>
                    <strong className="text-[#18181B]">Evidence: </strong>
                    {gap.evidenceExplanation}
                  </span>
                </div>
              </div>

              {gap.recommendedAction && (
                <p className="rounded-lg border border-[#E8EAF0] bg-white px-3 py-2 text-xs text-[#18181B]">
                  <span className="font-semibold text-[#635BFF]">Next Action: </span>
                  {gap.recommendedAction}
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
