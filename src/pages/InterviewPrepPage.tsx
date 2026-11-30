import { useState } from 'react';
import { CheckCircle2, MessageSquareCode, Send, Sparkles } from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  evaluateInterviewAnswer,
  generateInterviewQuestions,
} from '@/services/interview.service';
import type { InterviewEvaluationDTO, InterviewQuestionDTO } from '@/types/api';
import type { InterviewFocusArea } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/empty-state';

export function InterviewPrepPage() {
  const { role } = useCareerPilot();
  const [focusArea, setFocusArea] = useState<InterviewFocusArea>('technical');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestionDTO[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<InterviewEvaluationDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const handleGenerate = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await generateInterviewQuestions(role.slug, focusArea);

      if (!res.success || !res.data?.questions) {
        notify.error(res.error?.message ?? 'Unable to generate interview questions.');
        return;
      }

      setSessionId(res.data.sessionId);
      setQuestions(res.data.questions);
      setActiveIndex(0);
      setAnswer('');
      setEvaluation(null);
      notify.success('Interview session ready');
    } catch {
      notify.error('Unable to generate interview questions. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId || !questions[activeIndex] || evaluating) return;
    if (answer.trim().length < 15) {
      notify.error('Please write at least 15 characters for a thorough evaluation.');
      return;
    }
    setEvaluating(true);
    try {
      const res = await evaluateInterviewAnswer(sessionId, questions[activeIndex].id, answer);

      if (!res.success || !res.data?.evaluation) {
        notify.error(res.error?.message ?? 'Unable to evaluate response.');
        return;
      }

      setEvaluation(res.data.evaluation);
      notify.success('Response evaluated');
    } catch {
      notify.error('Unable to evaluate response. Please retry.');
    } finally {
      setEvaluating(false);
    }
  };

  const activeQuestion = questions[activeIndex];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="bg-grain-subtle relative overflow-hidden rounded-2xl bg-[#15162B] p-6 text-white shadow-[0_18px_48px_-20px_rgba(21,22,43,0.55)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#635BFF]/30 blur-[70px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-[#22D3EE]/20 blur-[70px]"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge className="border-white/15 bg-white/10 text-[#22D3EE]">
              AI Interview Simulator
            </Badge>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Interview Preparation
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Structured mock interview practice tailored to{' '}
              <span className="font-semibold text-white">{role.title}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 p-1 backdrop-blur-sm">
            {(['technical', 'system_design', 'behavioral'] as const).map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => {
                  setFocusArea(area);
                  setQuestions([]);
                  setEvaluation(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all ${
                  focusArea === area
                    ? 'bg-white text-[#15162B] shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {area.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {questions.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={`Start a ${focusArea.replace('_', ' ')} interview session`}
          description={`Generate 4 tailored ${role.title} interview prompts with AI-backed evaluation and model answer outlines.`}
          actionLabel={loading ? 'Generating...' : 'Generate Interview Questions'}
          onAction={handleGenerate}
        />
      ) : (
        activeQuestion && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {questions.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setAnswer('');
                      setEvaluation(null);
                    }}
                    className={`rounded-lg border px-3 py-1 text-xs font-medium tabular-nums ${
                      idx === activeIndex
                        ? 'border-[#635BFF] bg-[#635BFF] text-white'
                        : 'border-[#E8EAF0] bg-white text-[#71717A]'
                    }`}
                  >
                    Q{idx + 1}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="secondary" isLoading={loading} onClick={handleGenerate}>
                New Session
              </Button>
            </div>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">{activeQuestion.topic}</Badge>
                  <Badge variant="default" className="capitalize">
                    {activeQuestion.difficulty}
                  </Badge>
                </div>
                <CardTitle className="mt-2 flex items-start gap-2 text-base">
                  <MessageSquareCode className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
                  <span>{activeQuestion.question}</span>
                </CardTitle>
                <CardDescription>
                  Cover concrete trade-offs, edge cases, and verification steps.
                </CardDescription>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="interview-answer">Your Structured Response</Label>
                    <Textarea
                      id="interview-answer"
                      rows={6}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Outline your architecture, key trade-offs, edge cases, and verification..."
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="submit" size="sm" isLoading={evaluating}>
                      <Send className="h-3.5 w-3.5" /> Evaluate Response
                    </Button>
                  </div>
                </form>

                {evaluation && (
                  <div className="mt-5 space-y-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                        Evaluation Feedback
                      </span>
                      <Badge variant="primary" className="tabular-nums">
                        Score: {evaluation.score}%
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-[#18181B]">Strengths</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#71717A]">
                          {evaluation.strengths.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-[#18181B]">Improvements</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#71717A]">
                          {evaluation.improvements.map((i) => (
                            <li key={i}>{i}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#E8EAF0] bg-white p-3 text-xs text-[#71717A]">
                      <strong className="text-[#18181B]">Model Answer Outline: </strong>
                      {evaluation.modelAnswerOutline}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )
      )}
    </div>
  );
}
