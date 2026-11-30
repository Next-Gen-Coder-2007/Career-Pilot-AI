import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, Flag, Loader2, Maximize2, RotateCcw } from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  fetchUserAssessments,
  generateAssessment,
  gradeAssessment,
  saveAssessmentProgress,
  type AssessmentHistoryItem,
} from '@/services/assessment.service';
import type {
  AssessmentAnswerInput,
  AssessmentDifficultyTarget,
  AssessmentMode,
  AssessmentQuestion,
  EvaluateAssessmentResponse,
} from '@/types/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AssessmentIntro } from '@/components/assessment/AssessmentIntro';
import { QuizRunner } from '@/components/assessment/QuizRunner';
import { AssessmentResults } from '@/components/assessment/AssessmentResults';

type ViewPhase = 'loading' | 'intro' | 'running' | 'review' | 'results';

export function AssessmentPage() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const { role, skills } = useCareerPilot();

  const [phase, setPhase] = useState<ViewPhase>('loading');
  const [busy, setBusy] = useState(false);

  const [mode, setMode] = useState<AssessmentMode>('standard');
  const [difficultyTarget, setDifficultyTarget] =
    useState<AssessmentDifficultyTarget>('adaptive');
  const [focusSkills, setFocusSkills] = useState<string[]>([]);

  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [results, setResults] = useState<EvaluateAssessmentResponse | null>(null);
  const [history, setHistory] = useState<AssessmentHistoryItem[]>([]);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const supportsFullscreen =
    typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen);

  const enterFullscreen = async () => {
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser may require direct user gesture; fullscreen gate will prompt
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const availableSkills = useMemo(() => {
    const names = new Set<string>();
    for (const comp of role.competencies ?? []) {
      names.add(comp.skillName);
    }
    for (const s of skills ?? []) {
      names.add(s.skillName);
    }
    return Array.from(names);
  }, [role.competencies, skills]);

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
        const maxIdx = Math.max(0, res.data.inProgress.questions.length - 1);
        setCurrentIndex(Math.min(maxIdx, res.data.inProgress.currentIndex ?? 0));
        setElapsedSeconds(res.data.inProgress.elapsedSeconds ?? 0);
        setFlaggedIds(new Set(res.data.inProgress.flaggedIds ?? []));
      }
      if (res.data?.latestCompleted) {
        setResults(res.data.latestCompleted);
      }
      setHistory(res.data?.history ?? []);
      setPhase(res.data?.latestCompleted && !res.data.inProgress ? 'results' : 'intro');
    });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (phase !== 'running') return;
    if (supportsFullscreen && !isBrowserFullscreen) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, supportsFullscreen, isBrowserFullscreen]);

  const toAnswerArray = (): AssessmentAnswerInput[] =>
    questions.map((q) => {
      const val = answers[q.id] ?? '';
      return q.type === 'multiple_choice'
        ? { questionId: q.id, selectedOption: val }
        : { questionId: q.id, shortAnswer: val };
    });

  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());

  const handleStartNew = async (overrideFocus?: string[], overrideMode?: AssessmentMode) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await generateAssessment(
        role.slug,
        overrideFocus ?? (focusSkills.length > 0 ? focusSkills : undefined),
        {
          mode: overrideMode ?? mode,
          difficultyTarget,
        }
      );

      if (!res.success || !res.data?.questions) {
        notify.error(res.error?.message ?? 'Unable to generate assessment.');
        return;
      }

      setAssessmentId(res.data.assessmentId);
      setQuestions(res.data.questions);
      setAnswers({});
      setFlaggedIds(new Set());
      setCurrentIndex(0);
      setElapsedSeconds(0);
      setPhase('running');
      void enterFullscreen();
      notify.success('Personalized technical assessment ready');
    } catch {
      notify.error('Unable to generate assessment. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const persistProgress = (overrideIdx?: number, overrideFlagged?: Set<string>) => {
    if (!assessmentId || !user) return Promise.resolve();
    const snapshotAnswers = toAnswerArray();
    const snapshotMeta = {
      currentIndex: overrideIdx ?? currentIndex,
      elapsedSeconds,
      flaggedIds: Array.from(overrideFlagged ?? flaggedIds),
    };
    const next = persistQueueRef.current.then(async () => {
      const res = await saveAssessmentProgress(assessmentId, user.uid, snapshotAnswers, snapshotMeta);
      if (!res.success && res.error) {
        notify.error('Could not sync your latest answer. Check your connection.');
      }
    });
    persistQueueRef.current = next.catch(() => undefined);
    return next;
  };

  const handleNavigateQuestion = async (nextIdx: number) => {
    setCurrentIndex(nextIdx);
    void persistProgress(nextIdx);
  };

  const handleGoToReview = async () => {
    await persistProgress();
    setPhase('review');
  };

  const handleSaveAndExit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await persistProgress();
      await exitFullscreen();
      notify.success('Progress saved. You can resume anytime.');
      setPhase('intro');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      void persistProgress(undefined, next);
      return next;
    });
  };

  const handleToggleFocusSkill = (skill: string) => {
    setFocusSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleSubmitForGrading = async () => {
    if (!assessmentId || busy) return;
    setBusy(true);
    try {
      await persistQueueRef.current;
      const res = await gradeAssessment(assessmentId, toAnswerArray());

      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Failed to evaluate assessment.');
        return;
      }

      setResults(res.data);
      setAssessmentId(null);
      if (user) {
        const refreshed = await fetchUserAssessments(user.uid);
        if (refreshed.success && refreshed.data) {
          setHistory(refreshed.data.history);
        }
      }
      await refreshProfile();
      await exitFullscreen();
      setPhase('results');
      notify.success('Assessment evaluated and saved');
    } catch {
      notify.error('Failed to evaluate assessment. Your answers are preserved—please retry.');
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'loading') {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Technical Assessment Suite
          </h2>
          <p className="mt-1 text-sm text-[#71717A]">
            Industry-grade diagnostic evaluation tailored for{' '}
            <span className="font-medium text-[#18181B]">{role.title}</span>.
          </p>
        </div>

        {phase === 'results' && (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPhase('intro')}>
              Configure New
            </Button>
            <Button size="sm" onClick={() => handleStartNew()} isLoading={busy}>
              <RotateCcw className="h-4 w-4" /> Retake Assessment
            </Button>
          </div>
        )}
      </div>

      {phase === 'intro' && (
        <AssessmentIntro
          roleTitle={role.title}
          availableSkills={availableSkills}
          mode={mode}
          onModeChange={setMode}
          difficultyTarget={difficultyTarget}
          onDifficultyChange={setDifficultyTarget}
          selectedFocusSkills={focusSkills}
          onToggleFocusSkill={handleToggleFocusSkill}
          onClearFocusSkills={() => setFocusSkills([])}
          inProgressQuestions={questions}
          inProgressAnsweredCount={answeredCount}
          hasInProgress={Boolean(assessmentId && questions.length > 0)}
          history={history}
          busy={busy}
          onResume={() => {
            setPhase('running');
            void enterFullscreen();
          }}
          onStartNew={() => handleStartNew()}
          onViewHistoryRecord={(record) => {
            setResults(record);
            setPhase('results');
          }}
        />
      )}

      {(phase === 'running' || phase === 'review') &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#FAFAFF] px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-5xl space-y-5">
            {supportsFullscreen && !isBrowserFullscreen ? (
              <Card className="mx-auto mt-16 max-w-lg border-[#635BFF]/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Maximize2 className="h-5 w-5 text-[#635BFF]" />
                    Fullscreen Mode Required
                  </CardTitle>
                  <CardDescription>
                    To keep your assessment distraction-free and proctored, please enter fullscreen
                    mode to continue. Your progress and timer are preserved.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <Button variant="secondary" onClick={handleSaveAndExit}>
                    Save &amp; Exit
                  </Button>
                  <Button onClick={() => void enterFullscreen()}>
                    <Maximize2 className="h-4 w-4" /> Enter Fullscreen
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8EAF0] pb-3">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-[#18181B]">
                      {role.title} — Technical Assessment
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Distraction-free exam mode · Press Esc anytime to pause and save
                    </p>
                  </div>
                  <Badge variant="primary">Fullscreen Active</Badge>
                </div>

                {phase === 'running' && (
                  <QuizRunner
                    questions={questions}
                    answers={answers}
                    flaggedIds={flaggedIds}
                    currentIndex={currentIndex}
                    elapsedSeconds={elapsedSeconds}
                    onSelectAnswer={(qid, val) => setAnswers((prev) => ({ ...prev, [qid]: val }))}
                    onToggleFlag={handleToggleFlag}
                    onNavigate={handleNavigateQuestion}
                    onGoToReview={handleGoToReview}
                    onSaveAndExit={handleSaveAndExit}
                  />
                )}

                {phase === 'review' && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ClipboardCheck className="h-5 w-5 text-[#635BFF]" />
                        Pre-Submission Review
                      </CardTitle>
                      <CardDescription>
                        You answered {answeredCount} of {questions.length} questions
                        {flaggedIds.size > 0 ? ` (${flaggedIds.size} flagged for review)` : ''}.
                        Unanswered questions are scored as 0.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {questions.map((q, idx) => {
                        const hasAnswer = (answers[q.id] ?? '').trim().length > 0;
                        const isFlagged = flaggedIds.has(q.id);
                        return (
                          <div
                            key={q.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] px-4 py-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="truncate text-sm font-medium text-[#18181B]">
                                {idx + 1}. {q.skillName} — {q.prompt}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={hasAnswer ? 'success' : 'warning'}>
                                  {hasAnswer ? 'Answered' : 'Unanswered'}
                                </Badge>
                                {isFlagged && (
                                  <Badge variant="warning" className="gap-1">
                                    <Flag className="h-3 w-3 fill-current" /> Flagged
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setCurrentIndex(idx);
                                setPhase('running');
                              }}
                            >
                              {hasAnswer ? 'Edit' : 'Answer'}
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
              </>
            )}
            </div>
          </div>,
          document.body
        )}

      {phase === 'results' && results && (
        <AssessmentResults
          results={results}
          onGoToRoadmap={() => navigate('/roadmap')}
          onGoToDashboard={() => navigate('/dashboard')}
          onPracticeWeakSkills={(weak) => {
            setFocusSkills(weak);
            setMode('quick_sprint');
            void handleStartNew(weak, 'quick_sprint');
          }}
        />
      )}
    </div>
  );
}
