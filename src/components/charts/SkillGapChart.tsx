import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SkillGapItem } from '@/types/api';
import { SKILL_LEVEL_NUMERIC } from '@/lib/career-data';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export interface SkillGapChartProps {
  skillGaps: SkillGapItem[];
  roleTitle: string;
}

export function SkillGapChart({ skillGaps, roleTitle }: SkillGapChartProps) {
  const [chartMode, setChartMode] = useState<'bar' | 'radar'>('bar');

  const data = skillGaps.map((gap) => ({
    skill: gap.skillName,
    Current: SKILL_LEVEL_NUMERIC[gap.currentLevel],
    Required: SKILL_LEVEL_NUMERIC[gap.requiredLevel],
    source: gap.source,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Skill Gap Analysis</CardTitle>
          <CardDescription>
            Current proficiency vs. {roleTitle} benchmark (0 = None, 3 = Advanced)
          </CardDescription>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-1">
          <Button
            size="sm"
            variant={chartMode === 'bar' ? 'secondary' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => setChartMode('bar')}
          >
            Bar
          </Button>
          <Button
            size="sm"
            variant={chartMode === 'radar' ? 'secondary' : 'ghost'}
            className="h-7 px-2.5 text-xs"
            onClick={() => setChartMode('radar')}
          >
            Radar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'bar' ? (
              <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid stroke="#E8EAF0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="skill"
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  axisLine={{ stroke: '#E8EAF0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 3]}
                  ticks={[0, 1, 2, 3]}
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#15162B',
                    borderColor: '#2A2C4E',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                    boxShadow: '0 10px 24px rgba(21,22,43,0.25)',
                  }}
                  itemStyle={{ color: '#F8FAFC' }}
                  labelStyle={{ color: '#22D3EE', fontWeight: 600 }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Current" fill="#635BFF" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Required" fill="#22C55E" fillOpacity={0.35} radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            ) : (
              <RadarChart data={data} outerRadius="72%">
                <PolarGrid stroke="#E8EAF0" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: '#71717A', fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 3]} tick={false} axisLine={false} />
                <Radar
                  name="Required"
                  dataKey="Required"
                  stroke="#94A3B8"
                  fill="#94A3B8"
                  fillOpacity={0.18}
                />
                <Radar
                  name="Current"
                  dataKey="Current"
                  stroke="#635BFF"
                  fill="#635BFF"
                  fillOpacity={0.28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E8EAF0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </RadarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
