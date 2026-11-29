import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  fetchUserAssessments,
  generateAssessment,
  gradeAssessment,
  saveAssessmentProgress,
} from '@/services/assessment.service';
import type {
  AssessmentAnswerInput,
  AssessmentQuestion,
  EvaluateAssessmentResponse,
} from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

type ViewPhase = 'loading' | 'intro' | 'running' | 'review' | 'results';

export function AssessmentPage() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const { role } = useCareerPilot();

  const [phase, setPhase] = useState<ViewPhase>('loading');
  const [busy, setBusy] = useState(false);

  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<EvaluateAssessmentResponse | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setPhase('loading');

    fetchUserAssessments(user.uid).then((res) => {
      if (!active) return;
      if (!res.success && res.error) {
        notify.error(res.error.message);
        setPhase('intro');
        return;
      }

      if (res.data?.inProgress && res.data.inProgress.questions.length > 0) {
        setAssessmentId(res.data.inProgress.assessmentId);
        setQuestions(res.data.inProgress.questions);
        const restored: Record<string, string> = {};
        for (const a of res.data.inProgress.answers) {
          restored[a.questionId] = a.selectedOption ?? a.shortAnswer ?? '';
        }
        setAnswers(restored);
      }
      if (res.data?.latestCompleted) {
        setResults(res.data.latestCompleted);
      }
      setPhase(res.data?.latestCompleted && !res.data.inProgress ? 'results' : 'intro');
    });

    return () => {
      active = false;
    };
  }, [user]);

  const toAnswerArray = (): AssessmentAnswerInput[] =>
    questions.map((q) => {
      const val = answers[q.id] ?? '';
      return q.type === 'multiple_choice'
        ? { questionId: q.id, selectedOption: val }
        : { questionId: q.id, shortAnswer: val };
    });

  const handleStartNew = async () => {
    setBusy(true);
    const res = await generateAssessment(role.slug);
    setBusy(false);

    if (!res.success || !res.data?.questions) {
      notify.error(res.error?.message ?? 'Unable to generate assessment.');
      return;
    }

    setAssessmentId(res.data.assessmentId);
    setQuestions(res.data.questions);
    setAnswers({});
    setCurrentIndex(0);
    setPhase('running');
    notify.success('Personalized technical assessment ready');
  };

  const persistProgress = async () => {
    if (!assessmentId || !user) return;
    await saveAssessmentProgress(assessmentId, user.uid, toAnswerArray());
  };

  const handleNavigateQuestion = async (nextIdx: number) => {
    await persistProgress();
    setCurrentIndex(nextIdx);
  };

  const handleGoToReview = async () => {
    await persistProgress();
    setPhase('review');
  };

  const handleSubmitForGrading = async () => {
    if (!assessmentId) return;
    setBusy(true);
    const res = await gradeAssessment(assessmentId, toAnswerArray());
    setBusy(false);

    if (!res.success || !res.data) {
      notify.error(res.error?.message ?? 'Failed to evaluate assessment.');
      return;
    }

    setResults(res.data);
    await refreshProfile();
    setPhase('results');
    notify.success('Assessment evaluated and saved');
  };

  if (phase === 'loading') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Adaptive Technical Assessment
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Evidence-based evaluation tailored for <span className="font-medium text-[#18181B]">{role.title}</span>.
          </p>
        </div>

        {phase === 'results' && (
          <Button size="sm" onClick={handleStartNew} isLoading={busy}>
            <RotateCcw className="h-4 w-4" /> Retake Assessment
          </Button>
        )}
      </div>

      {phase === 'intro' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#635BFF]" />
              Ready to benchmark your skills?
            </CardTitle>
            <CardDescription>
              We generate 8–10 role-specific questions across multiple-choice, conceptual,
              short-answer, and scenario formats. Your progress is saved automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {questions.length > 0 && assessmentId ? (
              <>
                <Button onClick={() => setPhase('running')}>
                  <Play className="h-4 w-4" /> Resume In-Progress ({answeredCount}/{questions.length})
                </Button>
                <Button variant="secondary" onClick={handleStartNew} isLoading={busy}>
                  Start Fresh Assessment
                </Button>
              </>
            ) : (
              <Button onClick={handleStartNew} isLoading={busy}>
                <Play className="h-4 w-4" /> Generate Personalized Assessment
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {phase === 'running' && currentQuestion && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#71717A]">
            <span className="tabular-nums">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <span className="tabular-nums">{answeredCount} answered</span>
          </div>

          <Progress
            value={((currentIndex + 1) / questions.length) * 100}
            ariaLabel="Assessment question progress"
          />

          <div className="flex flex-wrap gap-1.5">
            {questions.map((q, idx) => {
              const isAnswered = (answers[q.id] ?? '').trim().length > 0;
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleNavigateQuestion(idx)}
                  className={`h-7 w-7 rounded-md border text-xs font-medium tabular-nums transition-colors ${
                    isCurrent
                      ? 'border-[#635BFF] bg-[#635BFF] text-white'
                      : isAnswered
                        ? 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A]'
                        : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{currentQuestion.skillName}</Badge>
                {currentQuestion.skillCategory && (
                  <Badge variant="default">{currentQuestion.skillCategory}</Badge>
                )}
                <Badge variant="default" className="capitalize">
                  {currentQuestion.difficulty}
                </Badge>
                <Badge variant="default" className="capitalize">
                  {currentQuestion.type.replace('_', ' ')}
                </Badge>
              </div>
              <CardTitle className="mt-3 text-base leading-relaxed">
                {currentQuestion.prompt}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {currentQuestion.type === 'multiple_choice' && currentQuestion.options ? (
                <div className="space-y-2">
                  {currentQuestion.options.map((opt) => {
                    const selected = answers[currentQuestion.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt }))
                        }
                        className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                          selected
                            ? 'border-[#635BFF] bg-[#635BFF]/[0.08] font-medium text-[#18181B]'
                            : 'border-[#E8EAF0] bg-white text-[#18181B] hover:bg-[#F8F9FC]'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#635BFF]" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Textarea
                  rows={5}
                  value={answers[currentQuestion.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                  }
                  placeholder="Write a concise, technically precise answer..."
                />
              )}

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIndex === 0}
                  onClick={() => handleNavigateQuestion(currentIndex - 1)}
                >
                  <ArrowLeft className="h-4 w-4" /> Previous
                </Button>

                {currentIndex < questions.length - 1 ? (
                  <Button size="sm" onClick={() => handleNavigateQuestion(currentIndex + 1)}>
                    Next <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={handleGoToReview}>
                    <ClipboardCheck className="h-4 w-4" /> Review Answers
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {phase === 'review' && (
        <Card>
          <CardHeader>
            <CardTitle>Review Before Submission</CardTitle>
            <CardDescription>
              You answered {answeredCount} of {questions.length} questions. Unanswered questions
              are scored as 0 and marked separately from incorrect attempts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {questions.map((q, idx) => {
              const hasAnswer = (answers[q.id] ?? '').trim().length > 0;
              return (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#18181B]">
                      {idx + 1}. {q.skillName} — {q.prompt}
                    </p>
                    <Badge variant={hasAnswer ? 'success' : 'warning'} className="mt-1">
                      {hasAnswer ? 'Answered' : 'Unanswered'}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setPhase('running');
                    }}
                  >
                    Edit
                  </Button>
                </div>
              );
            })}

            <div className="flex justify-between pt-3">
              <Button variant="secondary" onClick={() => setPhase('running')}>
                Back to Questions
              </Button>
              <Button onClick={handleSubmitForGrading} isLoading={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit for Evaluation
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {phase === 'results' && results && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardDescription>Verified Assessment Score</CardDescription>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="tabular-nums text-3xl font-semibold text-[#18181B]">
                      {results.overallScore ?? 0}%
                    </span>
                    {results.proficiencyLevel && (
                      <Badge variant="primary">{results.proficiencyLevel}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => navigate('/roadmap')}>
                    View Roadmap
                  </Button>
                  <Button size="sm" onClick={() => navigate('/dashboard')}>
                    Go to Dashboard
                  </Button>
                </div>
              </div>
            </CardHeader>
            {results.feedbackSummary && (
              <CardContent>
                <p className="text-sm text-[#71717A]">{results.feedbackSummary}</p>
              </CardContent>
            )}
          </Card>

          {(results.strengths?.length || results.weaknesses?.length) && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Observed Strengths</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#71717A]">
                    {(results.strengths ?? []).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Topics Requiring Improvement</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-[#71717A]">
                    {(results.improvementTopics ?? results.weaknesses ?? []).map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          )}

          {results.questionEvaluations && results.questionEvaluations.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[15px] font-semibold text-[#18181B]">
                Question-by-Question Breakdown
              </h3>
              {results.questionEvaluations.map((qe, idx) => (
                <Card key={qe.questionId}>
                  <CardContent className="space-y-2.5 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-xs font-medium text-[#71717A]">
                          Q{idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-[#18181B]">
                          {qe.skillName}
                        </span>
                        <Badge variant="default">{qe.proficiencyLevel}</Badge>
                      </div>
                      <Badge
                        variant={
                          qe.status === 'correct'
                            ? 'success'
                            : qe.status === 'partial'
                              ? 'primary'
                              : qe.status === 'unanswered'
                                ? 'warning'
                                : 'error'
                        }
                        className="capitalize"
                      >
                        {qe.status === 'unanswered' && (
                          <HelpCircle className="h-3 w-3" />
                        )}
                        {qe.status === 'incorrect' && (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {qe.status} ({qe.score}%)
                      </Badge>
                    </div>
                    <p className="text-[13px] text-[#18181B]">
                      <span className="font-medium text-[#71717A]">AI Feedback: </span>
                      {qe.aiFeedback}
                    </p>
                    <p className="text-[13px] text-[#71717A]">
                      <span className="font-medium text-[#18181B]">Reference Explanation: </span>
                      {qe.explanation}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
