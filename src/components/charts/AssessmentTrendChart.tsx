import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { AssessmentHistoryPoint } from '@/services/readiness.service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

export interface AssessmentTrendChartProps {
  history: AssessmentHistoryPoint[];
  onStartAssessment: () => void;
}

export function AssessmentTrendChart({
  history,
  onStartAssessment,
}: AssessmentTrendChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Skill &amp; Assessment Progression</CardTitle>
        <CardDescription>
          Verified assessment scores recorded over time (0–100%)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No assessment history yet"
            description="Complete your first adaptive assessment to start tracking verified score improvements over time."
            actionLabel="Take Assessment"
            onAction={onStartAssessment}
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 8, right: 16, left: -16, bottom: 4 }}>
                <defs>
                  <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#635BFF" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E6E8F2" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: '#646881', fontSize: 12 }}
                  axisLine={{ stroke: '#E6E8F2' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#646881', fontSize: 12 }}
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
                  }}
                  itemStyle={{ color: '#22D3EE' }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="Assessment Score"
                  stroke="#635BFF"
                  strokeWidth={2.5}
                  fill="url(#scoreAreaGrad)"
                  dot={{ r: 4, fill: '#635BFF', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#22D3EE', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
