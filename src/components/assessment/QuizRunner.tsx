import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Eraser,
  Flag,
  Keyboard,
  Lightbulb,
  LogOut,
} from 'lucide-react';
import type { AssessmentQuestion } from '@/types/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/input';

interface QuizRunnerProps {
  questions: AssessmentQuestion[];
  answers: Record<string, string>;
  flaggedIds: Set<string>;
  currentIndex: number;
  elapsedSeconds: number;
  onSelectAnswer: (questionId: string, value: string) => void;
  onToggleFlag: (questionId: string) => void;
  onNavigate: (nextIdx: number) => void;
  onGoToReview: () => void;
  onSaveAndExit: () => void;
}

type NavFilter = 'all' | 'unanswered' | 'flagged';

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizRunner({
  questions,
  answers,
  flaggedIds,
  currentIndex,
  elapsedSeconds,
  onSelectAnswer,
  onToggleFlag,
  onNavigate,
  onGoToReview,
  onSaveAndExit,
}: QuizRunnerProps) {
  const [navFilter, setNavFilter] = useState<NavFilter>('all');
  const [showHint, setShowHint] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;
  const totalBudgetSeconds = questions.reduce(
    (sum, q) => sum + (q.estimatedSeconds ?? 90),
    0
  );
  const remainingSeconds = Math.max(0, totalBudgetSeconds - elapsedSeconds);
  const isLowTime = remainingSeconds > 0 && remainingSeconds <= Math.round(totalBudgetSeconds * 0.15);

  useEffect(() => {
    setShowHint(false);
    setCopiedCode(false);
  }, [currentIndex]);

  useEffect(() => {
    if (!currentQuestion) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.isContentEditable;

      if (isTyping) return;

      if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) {
        e.preventDefault();
        onNavigate(currentIndex + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        e.preventDefault();
        onNavigate(currentIndex - 1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFlag(currentQuestion.id);
      } else if (
        currentQuestion.type === 'multiple_choice' &&
        currentQuestion.options &&
        currentQuestion.options.length > 0
      ) {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const optIdx = keyMap[e.key.toLowerCase()];
        if (optIdx !== undefined && currentQuestion.options[optIdx]) {
          e.preventDefault();
          onSelectAnswer(currentQuestion.id, currentQuestion.options[optIdx]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQuestion, currentIndex, questions.length, onNavigate, onToggleFlag, onSelectAnswer]);

  if (!currentQuestion) return null;

  const currentAnswer = answers[currentQuestion.id] ?? '';
  const isFlagged = flaggedIds.has(currentQuestion.id);
  const wordCount = currentAnswer.trim() ? currentAnswer.trim().split(/\s+/).length : 0;

  const handleCopyCode = async () => {
    if (!currentQuestion.codeSnippet) return;
    try {
      await navigator.clipboard.writeText(currentQuestion.codeSnippet);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const difficultyBadgeVariant =
    currentQuestion.difficulty === 'advanced'
      ? 'warning'
      : currentQuestion.difficulty === 'intermediate'
        ? 'primary'
        : 'success';

  const visibleIndices = questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      if (navFilter === 'unanswered') return !(answers[q.id] ?? '').trim();
      if (navFilter === 'flagged') return flaggedIds.has(q.id);
      return true;
    });

  return (
    <div className="space-y-4">
      {/* Top Exam Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8EAF0] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#18181B]">
            <span className="tabular-nums font-semibold">
              Q{currentIndex + 1} / {questions.length}
            </span>
            <span className="text-[#D4D4D8]">|</span>
            <span className="tabular-nums text-[#71717A]">{answeredCount} answered</span>
            {flaggedIds.size > 0 && (
              <>
                <span className="text-[#D4D4D8]">|</span>
                <span className="flex items-center gap-1 tabular-nums text-[#D97706]">
                  <Flag className="h-3 w-3 fill-current" /> {flaggedIds.size} flagged
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums ${
              isLowTime
                ? 'border-[#D97706]/40 bg-[#D97706]/10 text-[#B45309]'
                : 'border-[#E8EAF0] bg-[#F8F9FC] text-[#18181B]'
            }`}
            title="Recommended pacing timer"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatClock(remainingSeconds)}</span>
          </div>

          <Button size="sm" variant="secondary" onClick={onSaveAndExit}>
            <LogOut className="h-3.5 w-3.5" /> Save & Exit
          </Button>
        </div>
      </div>

      <Progress
        value={(answeredCount / questions.length) * 100}
        ariaLabel="Assessment completion progress"
      />

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_260px]">
        {/* Question Stage */}
        <Card className="min-w-0">
          <CardHeader className="space-y-3 border-b border-[#E8EAF0] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="primary">{currentQuestion.skillName}</Badge>
                {currentQuestion.skillCategory && (
                  <Badge variant="default">{currentQuestion.skillCategory}</Badge>
                )}
                <Badge variant={difficultyBadgeVariant} className="capitalize">
                  {currentQuestion.difficulty}
                </Badge>
                <Badge variant="default" className="capitalize">
                  {currentQuestion.type.replace('_', ' ')}
                </Badge>
                {currentQuestion.estimatedSeconds && (
                  <Badge variant="default" className="tabular-nums">
                    ~{Math.max(1, Math.round(currentQuestion.estimatedSeconds / 60))}m
                  </Badge>
                )}
              </div>

              <button
                type="button"
                onClick={() => onToggleFlag(currentQuestion.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isFlagged
                    ? 'border-[#D97706]/40 bg-[#D97706]/10 text-[#B45309]'
                    : 'border-[#E8EAF0] bg-white text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                <Flag className={`h-3.5 w-3.5 ${isFlagged ? 'fill-current' : ''}`} />
                {isFlagged ? 'Flagged' : 'Flag'}
              </button>
            </div>

            <CardTitle className="text-base leading-relaxed text-[#18181B]">
              {currentQuestion.prompt}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            {/* Code Snippet Block */}
            {currentQuestion.codeSnippet && (
              <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]">
                <div className="flex items-center justify-between border-b border-[#27272A] px-3.5 py-2 text-[11px] font-medium text-[#A1A1AA]">
                  <span>Code Context</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[#D4D4D8] hover:bg-white/10"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3 w-3 text-[#4ADE80]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#F4F4F5]">
                  <code>{currentQuestion.codeSnippet}</code>
                </pre>
              </div>
            )}

            {/* Answer Input */}
            {currentQuestion.type === 'multiple_choice' && currentQuestion.options ? (
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = currentAnswer === opt;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={`${currentQuestion.id}-${idx}`}
                      type="button"
                      onClick={() => onSelectAnswer(currentQuestion.id, opt)}
                      className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all ${
                        selected
                          ? 'border-[#635BFF] bg-[#635BFF]/[0.07] font-medium text-[#18181B] ring-1 ring-[#635BFF]/30'
                          : 'border-[#E8EAF0] bg-white text-[#18181B] hover:border-[#D0D5DD] hover:bg-[#F8F9FC]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums ${
                            selected
                              ? 'border-[#635BFF] bg-[#635BFF] text-white'
                              : 'border-[#E8EAF0] bg-[#F8F9FC] text-[#52525B] group-hover:border-[#D0D5DD]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </div>
                      {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#635BFF]" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <Textarea
                  rows={6}
                  value={currentAnswer}
                  onChange={(e) => onSelectAnswer(currentQuestion.id, e.target.value)}
                  placeholder="Structure your answer clearly: state the root cause or approach, trade-offs, and complexity or edge cases..."
                  className="font-sans text-sm leading-relaxed"
                />
                <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                  <span>Tip: Mention concrete trade-offs, complexity, or edge cases.</span>
                  <span className="tabular-nums">{wordCount} words</span>
                </div>
              </div>
            )}

            {/* Optional Technical Hint */}
            {currentQuestion.hint && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#635BFF] hover:underline"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {showHint ? 'Hide Hint' : 'Need a Hint?'}
                </button>
                {showHint && (
                  <div className="mt-2 rounded-lg border border-[#635BFF]/20 bg-[#635BFF]/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-[#3F3F46]">
                    {currentQuestion.hint}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EAF0] pt-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIndex === 0}
                  onClick={() => onNavigate(currentIndex - 1)}
                >
                  <ArrowLeft className="h-4 w-4" /> Previous
                </Button>
                {currentAnswer.trim().length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onSelectAnswer(currentQuestion.id, '')}
                  >
                    <Eraser className="h-3.5 w-3.5" /> Clear
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {currentIndex < questions.length - 1 ? (
                  <Button size="sm" onClick={() => onNavigate(currentIndex + 1)}>
                    Next <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={onGoToReview}>
                    <ClipboardCheck className="h-4 w-4" /> Review & Submit
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Navigator Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Question Navigator</CardTitle>
              <div className="mt-2 flex gap-1">
                {(['all', 'unanswered', 'flagged'] as NavFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNavFilter(f)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition-colors ${
                      navFilter === f
                        ? 'bg-[#18181B] text-white'
                        : 'bg-[#F4F4F5] text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {visibleIndices.length === 0 ? (
                <p className="text-xs text-[#71717A]">No questions match this filter.</p>
              ) : (
                <div className="grid grid-cols-5 gap-1.5">
                  {visibleIndices.map(({ q, idx }) => {
                    const isAnswered = (answers[q.id] ?? '').trim().length > 0;
                    const isCurrent = idx === currentIndex;
                    const qFlagged = flaggedIds.has(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onNavigate(idx)}
                        className={`relative flex h-9 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-all ${
                          isCurrent
                            ? 'border-[#635BFF] bg-[#635BFF] text-white shadow-sm'
                            : isAnswered
                              ? 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                              : 'border-[#E8EAF0] bg-white text-[#52525B] hover:border-[#D0D5DD] hover:text-[#18181B]'
                        }`}
                      >
                        {idx + 1}
                        {qFlagged && (
                          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-[#D97706]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5 border-t border-[#E8EAF0] pt-3 text-[11px] text-[#71717A]">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#635BFF]" /> Current
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#16A34A]/40 bg-[#16A34A]/15" />{' '}
                  Answered
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Flagged for review
                </div>
              </div>

              <Button variant="secondary" size="sm" className="w-full" onClick={onGoToReview}>
                <ClipboardCheck className="h-4 w-4" /> Review All ({answeredCount}/{questions.length})
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 p-4 text-[11px] text-[#71717A]">
              <div className="flex items-center gap-1.5 font-semibold text-[#18181B]">
                <Keyboard className="h-3.5 w-3.5 text-[#635BFF]" />
                Keyboard Shortcuts
              </div>
              <div className="flex justify-between">
                <span>Select option</span>
                <kbd className="rounded border border-[#E8EAF0] bg-[#F8F9FC] px-1.5 py-0.5 font-mono text-[10px]">
                  1-4 / A-D
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Navigate</span>
                <kbd className="rounded border border-[#E8EAF0] bg-[#F8F9FC] px-1.5 py-0.5 font-mono text-[10px]">
                  ← / →
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Flag question</span>
                <kbd className="rounded border border-[#E8EAF0] bg-[#F8F9FC] px-1.5 py-0.5 font-mono text-[10px]">
                  F
                </kbd>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
