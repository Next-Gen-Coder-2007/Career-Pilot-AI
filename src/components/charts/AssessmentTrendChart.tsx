import {
  CartesianGrid,
  Line,
  LineChart,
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
              <LineChart data={history} margin={{ top: 8, right: 16, left: -16, bottom: 4 }}>
                <CartesianGrid stroke="#E8EAF0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  axisLine={{ stroke: '#E8EAF0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E8EAF0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  name="Assessment Score"
                  stroke="#635BFF"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#635BFF' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
