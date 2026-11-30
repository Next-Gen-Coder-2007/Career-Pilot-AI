import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import type { EvaluateAssessmentResponse, QuestionEvaluation } from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CodeBlock } from '@/components/ui/code-block';

interface AssessmentResultsProps {
  results: EvaluateAssessmentResponse;
  onGoToRoadmap: () => void;
  onGoToDashboard: () => void;
  onPracticeWeakSkills: (skills: string[]) => void;
}

type EvalFilter = 'all' | 'correct' | 'partial' | 'incorrect' | 'unanswered';

export function AssessmentResults({
  results,
  onGoToRoadmap,
  onGoToDashboard,
  onPracticeWeakSkills,
}: AssessmentResultsProps) {
  const [filter, setFilter] = useState<EvalFilter>('all');

  const evaluations = results.questionEvaluations ?? [];

  const stats = useMemo(() => {
    let correct = 0;
    let partial = 0;
    let incorrect = 0;
    let unanswered = 0;

    for (const qe of evaluations) {
      if (qe.status === 'correct') correct++;
      else if (qe.status === 'partial') partial++;
      else if (qe.status === 'unanswered') unanswered++;
      else incorrect++;
    }

    return { correct, partial, incorrect, unanswered, total: evaluations.length };
  }, [evaluations]);

  const skillBreakdown = useMemo(() => {
    const grouped = new Map<string, { total: number; count: number }>();
    for (const qe of evaluations) {
      const prev = grouped.get(qe.skillName) ?? { total: 0, count: 0 };
      grouped.set(qe.skillName, { total: prev.total + qe.score, count: prev.count + 1 });
    }
    return Array.from(grouped.entries())
      .map(([skillName, agg]) => ({
        skillName,
        avgScore: Math.round(agg.total / agg.count),
        count: agg.count,
      }))
      .sort((a, b) => a.avgScore - b.avgScore);
  }, [evaluations]);

  const weakSkills = useMemo(
    () => skillBreakdown.filter((s) => s.avgScore < 70).map((s) => s.skillName),
    [skillBreakdown]
  );

  const questionMap = useMemo(() => {
    const map = new Map<string, NonNullable<EvaluateAssessmentResponse['questions']>[number]>();
    for (const q of results.questions ?? []) {
      map.set(q.id, q);
    }
    return map;
  }, [results.questions]);

  const answerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of results.answers ?? []) {
      map.set(a.questionId, a.selectedOption ?? a.shortAnswer ?? '');
    }
    return map;
  }, [results.answers]);

  const filteredEvaluations = evaluations.filter((qe) =>
    filter === 'all' ? true : qe.status === filter
  );

  const getStatusBadge = (qe: QuestionEvaluation) => {
    const variant =
      qe.status === 'correct'
        ? 'success'
        : qe.status === 'partial'
          ? 'primary'
          : qe.status === 'unanswered'
            ? 'warning'
            : 'error';
    return (
      <Badge variant={variant} className="capitalize">
        {qe.status === 'correct' && <CheckCircle2 className="h-3 w-3" />}
        {qe.status === 'partial' && <Sparkles className="h-3 w-3" />}
        {qe.status === 'unanswered' && <HelpCircle className="h-3 w-3" />}
        {qe.status === 'incorrect' && <XCircle className="h-3 w-3" />}
        {qe.status} ({qe.score}%)
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Scorecard */}
      <Card>
        <CardHeader className="border-b border-[#E8EAF0] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#635BFF]" />
                <CardDescription className="font-medium text-[#52525B]">
                  Verified Diagnostic Scorecard
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="tabular-nums text-4xl font-semibold tracking-tight text-[#18181B]">
                  {results.overallScore ?? 0}%
                </span>
                {results.proficiencyLevel && (
                  <Badge variant="primary" className="text-xs">
                    {results.proficiencyLevel}
                  </Badge>
                )}
                {results.mode && (
                  <Badge variant="default" className="capitalize">
                    {results.mode.replace('_', ' ')}
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {weakSkills.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onPracticeWeakSkills(weakSkills)}
                >
                  <Target className="h-4 w-4 text-[#635BFF]" />
                  Drill Weak Skills ({weakSkills.length})
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onGoToRoadmap}>
                View Roadmap
              </Button>
              <Button size="sm" onClick={onGoToDashboard}>
                Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          {results.feedbackSummary && (
            <p className="text-sm leading-relaxed text-[#52525B]">{results.feedbackSummary}</p>
          )}

          {stats.total > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                <span className="text-[11px] font-medium text-[#71717A]">Correct</span>
                <p className="mt-1 tabular-nums text-lg font-semibold text-[#16A34A]">
                  {stats.correct}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                <span className="text-[11px] font-medium text-[#71717A]">Partial Credit</span>
                <p className="mt-1 tabular-nums text-lg font-semibold text-[#635BFF]">
                  {stats.partial}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                <span className="text-[11px] font-medium text-[#71717A]">Incorrect</span>
                <p className="mt-1 tabular-nums text-lg font-semibold text-[#DC2626]">
                  {stats.incorrect}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-3">
                <span className="text-[11px] font-medium text-[#71717A]">Unanswered</span>
                <p className="mt-1 tabular-nums text-lg font-semibold text-[#D97706]">
                  {stats.unanswered}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Skill-by-Skill Telemetry */}
      {skillBreakdown.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Skill-Level Accuracy Breakdown</CardTitle>
            <CardDescription>
              Sorted from lowest to highest score to highlight immediate leverage points.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {skillBreakdown.map((item) => (
              <div key={item.skillName} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#18181B]">
                    {item.skillName}
                    {item.count > 1 && (
                      <span className="ml-1 text-[#71717A]">({item.count} Qs)</span>
                    )}
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      item.avgScore >= 75
                        ? 'text-[#16A34A]'
                        : item.avgScore >= 50
                          ? 'text-[#D97706]'
                          : 'text-[#DC2626]'
                    }`}
                  >
                    {item.avgScore}%
                  </span>
                </div>
                <Progress value={item.avgScore} ariaLabel={`${item.skillName} score`} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Strengths & Gaps */}
      {(results.strengths?.length || results.weaknesses?.length) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                Observed Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#52525B]">
                {(results.strengths ?? []).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                Topics Requiring Improvement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#52525B]">
                {(results.improvementTopics ?? results.weaknesses ?? []).map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filterable Question-by-Question Review */}
      {evaluations.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[#18181B]">
              Question-by-Question Breakdown
            </h3>
            <div className="flex flex-wrap gap-1">
              {(['all', 'correct', 'partial', 'incorrect', 'unanswered'] as EvalFilter[]).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      filter === tab
                        ? 'border-[#18181B] bg-[#18181B] text-white'
                        : 'border-[#E8EAF0] bg-white text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredEvaluations.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-[#71717A]">
                No questions in this status category.
              </CardContent>
            </Card>
          ) : (
            filteredEvaluations.map((qe, idx) => {
              const originalQuestion = questionMap.get(qe.questionId);
              const submittedAnswer = answerMap.get(qe.questionId);

              return (
                <Card key={qe.questionId}>
                  <CardContent className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-xs font-semibold text-[#71717A]">
                          Q{idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-[#18181B]">
                          {qe.skillName}
                        </span>
                        <Badge variant="default">{qe.proficiencyLevel}</Badge>
                      </div>
                      {getStatusBadge(qe)}
                    </div>

                    {originalQuestion && (
                      <p className="text-sm font-medium text-[#18181B]">
                        {originalQuestion.prompt}
                      </p>
                    )}

                    {originalQuestion?.codeSnippet && (
                      <CodeBlock code={originalQuestion.codeSnippet} compact />
                    )}

                    {(submittedAnswer !== undefined || qe.submittedAnswer !== undefined || qe.correctAnswer) && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#E6E8F2] bg-[#FAFAFF] px-3.5 py-2.5 text-xs">
                          <span className="font-semibold text-[#52525B]">Your Answer: </span>
                          <span className="text-[#15162B]">
                            {(submittedAnswer ?? qe.submittedAnswer ?? '').trim()
                              ? (submittedAnswer ?? qe.submittedAnswer)
                              : 'No response submitted'}
                          </span>
                        </div>
                        {qe.correctAnswer && (
                          <div className="rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 px-3.5 py-2.5 text-xs">
                            <span className="font-semibold text-[#16A34A]">
                              Correct / Expected Answer:{' '}
                            </span>
                            <span className="text-[#15162B]">{qe.correctAnswer}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <p className="text-[13px] leading-relaxed text-[#18181B]">
                      <span className="font-semibold text-[#52525B]">AI Feedback: </span>
                      {qe.aiFeedback}
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#71717A]">
                      <span className="font-semibold text-[#18181B]">Reference Explanation: </span>
                      {qe.explanation}
                    </p>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
