import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bot,
  CheckCircle2,
  Cpu,
  Layers,
  MessageSquareCode,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { notify } from '@/lib/feedback';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  evaluateInterviewAnswer,
  finalizeLiveInterview,
  generateInterviewQuestions,
  sendLiveInterviewTurn,
  startLiveInterviewSession,
  type FinalInterviewReport,
  type InterviewTurnMessage,
} from '@/services/interview.service';
import type { InterviewEvaluationDTO, InterviewQuestionDTO } from '@/types/api';
import type { InterviewFocusArea } from '@/types/database';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { Progress } from '@/components/ui/progress';

const MAX_LIVE_TURNS = 5;

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function InterviewPrepPage() {
  const { role } = useCareerPilot();
  const [simMode, setSimMode] = useState<'live' | 'drill'>('live');
  const [focusArea, setFocusArea] = useState<InterviewFocusArea>('technical');

  // Live Interactive Voice/Chat State
  const [liveSessionId, setLiveSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<InterviewTurnMessage[]>([]);
  const [candidateTurnCount, setCandidateTurnCount] = useState(0);
  const [liveInput, setLiveInput] = useState('');
  const [liveBusy, setLiveBusy] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [canConclude, setCanConclude] = useState(false);
  const [finalReport, setFinalReport] = useState<FinalInterviewReport | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Classic Drill State
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestionDTO[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<InterviewEvaluationDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const speakText = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, finalReport]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify.info('Voice microphone is supported in Chrome/Edge. You can also type below.');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + ' ';
      }
      setLiveInput(combined.trim());
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleStartLive = async () => {
    if (liveBusy) return;
    setLiveBusy(true);
    setFinalReport(null);
    setCanConclude(false);
    setCandidateTurnCount(0);
    setLiveInput('');
    try {
      const res = await startLiveInterviewSession(role.slug, focusArea);
      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Unable to start live interview.');
        return;
      }
      setLiveSessionId(res.data.sessionId);
      setTranscript([res.data.firstMessage]);
      speakText(res.data.firstMessage.content);
      notify.success('Live AI Interviewer connected');
    } catch {
      notify.error('Unable to start live interview. Please retry.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleSendLiveTurn = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!liveSessionId || liveBusy) return;
    const trimmed = liveInput.trim();
    if (trimmed.length < 5) {
      notify.error('Please speak or type a complete response before sending.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const userMsg: InterviewTurnMessage = {
      role: 'candidate',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextTranscript = [...transcript, userMsg];
    const nextTurn = candidateTurnCount + 1;

    setTranscript(nextTranscript);
    setCandidateTurnCount(nextTurn);
    setLiveInput('');
    setLiveBusy(true);

    try {
      const res = await sendLiveInterviewTurn(
        liveSessionId,
        role.slug,
        focusArea,
        transcript,
        trimmed,
        nextTurn,
        MAX_LIVE_TURNS
      );
      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Interviewer failed to respond.');
        return;
      }
      setTranscript(res.data.updatedTranscript);
      const latestAi = res.data.updatedTranscript[res.data.updatedTranscript.length - 1];
      if (latestAi?.role === 'interviewer') {
        speakText(latestAi.content);
      }
      if (res.data.shouldWrapUp || nextTurn >= MAX_LIVE_TURNS) {
        setCanConclude(true);
      }
    } catch {
      notify.error('Interviewer connection interrupted. Please retry.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleFinishAndScore = async () => {
    if (!liveSessionId || liveBusy) return;
    if (candidateTurnCount === 0) {
      notify.error('Answer at least one question before generating a final score.');
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLiveBusy(true);
    try {
      const res = await finalizeLiveInterview(liveSessionId, role.slug, focusArea, transcript);
      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Unable to generate final score.');
        return;
      }
      setFinalReport(res.data);
      notify.success('Final interview scorecard ready');
    } catch {
      notify.error('Failed to score interview. Please retry.');
    } finally {
      setLiveBusy(false);
    }
  };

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
      {/* Dark-Navy AI Simulator Hero */}
      <div className="bg-grain-subtle relative overflow-hidden rounded-2xl bg-[#15162B] p-6 text-white shadow-[0_18px_48px_-20px_rgba(21,22,43,0.55)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#635BFF]/30 blur-[70px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-[#22D3EE]/20 blur-[70px]"
        />
        <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-white/15 bg-white/10 text-[#22D3EE]">
                AI Voice &amp; Chat Interviewer
              </Badge>
              {isSpeaking && (
                <Badge className="border-[#34D399]/40 bg-[#34D399]/20 text-[#34D399]">
                  AI Speaking...
                </Badge>
              )}
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Interactive Interview Simulator
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Converse live with an AI Principal Engineer for{' '}
              <span className="font-semibold text-white">{role.title}</span> and get scored at the end.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setSimMode('live')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  simMode === 'live'
                    ? 'bg-white text-[#15162B] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Live Voice / Chat
              </button>
              <button
                type="button"
                onClick={() => setSimMode('drill')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  simMode === 'drill'
                    ? 'bg-white text-[#15162B] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Question Drill
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-1">
              {(['technical', 'system_design', 'behavioral'] as const).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => {
                    setFocusArea(area);
                    setQuestions([]);
                    setEvaluation(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-all ${
                    focusArea === area
                      ? 'bg-[#635BFF] text-white shadow-sm'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {area.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* LIVE INTERACTIVE VOICE / CHAT MODE */}
      {simMode === 'live' && (
        <>
          {finalReport ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Overall Score"
                  value={finalReport.overallScore}
                  suffix="%"
                  pill={finalReport.verdict}
                  tone="indigo"
                  icon={Award}
                />
                <StatCard
                  label="Technical Depth"
                  value={finalReport.technicalDepth}
                  suffix="%"
                  tone="cyan"
                  icon={Cpu}
                />
                <StatCard
                  label="Problem Solving"
                  value={finalReport.problemSolving}
                  suffix="%"
                  tone="emerald"
                  icon={Layers}
                />
                <StatCard
                  label="Communication"
                  value={finalReport.communicationClarity}
                  suffix="%"
                  tone="amber"
                  icon={MessageSquareCode}
                />
              </div>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>Final Interview Evaluation</CardTitle>
                      <CardDescription>
                        Architecture &amp; Trade-offs: {finalReport.architectureAndTradeoffs}%
                      </CardDescription>
                    </div>
                    <Button size="sm" onClick={handleStartLive} isLoading={liveBusy}>
                      <RotateCcw className="h-4 w-4" /> Start New Interview
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <p className="text-sm leading-relaxed text-[#15162B]">{finalReport.summary}</p>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#16A34A]/20 bg-[#16A34A]/5 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                        Strengths Observed
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#15162B]">
                        {finalReport.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/5 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706]">
                        Areas to Improve
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#15162B]">
                        {finalReport.improvements.map((i) => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : transcript.length === 0 ? (
            <EmptyState
              icon={Bot}
              title={`Start a Live ${focusArea.replace('_', ' ')} AI Interview`}
              description={`Speak using your microphone or type in real time. The AI interviewer adapts follow-up questions to your answers and scores your full session at the end.`}
              actionLabel={liveBusy ? 'Connecting Interviewer...' : 'Start Live Interview'}
              onAction={handleStartLive}
            />
          ) : (
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-col gap-3 border-b border-[#E6E8F2] bg-[#FAFAFF] sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="primary" className="tabular-nums">
                      Turn {Math.min(candidateTurnCount + 1, MAX_LIVE_TURNS)} of {MAX_LIVE_TURNS}
                    </Badge>
                    <span className="text-xs text-[#646881] capitalize">
                      {focusArea.replace('_', ' ')} Round
                    </span>
                  </div>
                  <Progress
                    value={(candidateTurnCount / MAX_LIVE_TURNS) * 100}
                    ariaLabel="Interview progress"
                    className="w-48"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const next = !voiceEnabled;
                      setVoiceEnabled(next);
                      if (!next && 'speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        setIsSpeaking(false);
                      }
                    }}
                  >
                    {voiceEnabled ? (
                      <>
                        <Volume2 className="h-4 w-4 text-[#635BFF]" /> Voice On
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-4 w-4" /> Muted
                      </>
                    )}
                  </Button>

                  <Button
                    size="sm"
                    variant={canConclude ? 'primary' : 'secondary'}
                    isLoading={liveBusy}
                    disabled={candidateTurnCount === 0}
                    onClick={handleFinishAndScore}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Finish &amp; Score
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 p-5">
                <div className="max-h-[380px] space-y-3 overflow-y-auto pr-1">
                  {transcript.map((msg, idx) => {
                    const isAI = msg.role === 'interviewer';
                    return (
                      <div
                        key={`${msg.timestamp}-${idx}`}
                        className={`flex items-start gap-3 ${isAI ? '' : 'flex-row-reverse'}`}
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                            isAI
                              ? 'bg-gradient-to-br from-[#635BFF] to-[#8B5CF6]'
                              : 'bg-[#15162B]'
                          }`}
                        >
                          {isAI ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                        </div>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            isAI
                              ? 'border border-[#E6E8F2] bg-[#FAFAFF] text-[#15162B]'
                              : 'bg-[#635BFF] text-white'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {canConclude ? (
                  <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#635BFF]/25 bg-[#F1EEFF]/60 p-4 sm:flex-row">
                    <p className="text-xs font-medium text-[#15162B]">
                      Interview complete! Generate your detailed multi-dimensional scorecard now.
                    </p>
                    <Button size="sm" onClick={handleFinishAndScore} isLoading={liveBusy}>
                      <Award className="h-4 w-4" /> Generate Final Score
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSendLiveTurn} className="space-y-3 border-t border-[#E6E8F2] pt-4">
                    <Textarea
                      rows={3}
                      value={liveInput}
                      onChange={(e) => setLiveInput(e.target.value)}
                      placeholder={
                        isListening
                          ? 'Listening... speak naturally into your microphone.'
                          : 'Click the Mic to speak your answer, or type your response here...'
                      }
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={isListening ? 'destructive' : 'secondary'}
                        onClick={toggleVoiceInput}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="h-4 w-4" /> Stop Listening
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4 text-[#635BFF]" /> Speak Answer
                          </>
                        )}
                      </Button>

                      <Button type="submit" size="sm" isLoading={liveBusy}>
                        <Send className="h-4 w-4" /> Send Response
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* CLASSIC QUESTION DRILL MODE */}
      {simMode === 'drill' && (
        <>
          {questions.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title={`Start a ${focusArea.replace('_', ' ')} question drill`}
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
                    <Play className="h-3.5 w-3.5" /> New Session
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
                          rows={5}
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
                      <div className="mt-5 space-y-3 border-t border-[#E6E8F2] pt-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#15162B]">
                            AI Rubric Evaluation
                          </span>
                          <Badge variant="primary" className="tabular-nums">
                            {evaluation.score}%
                          </Badge>
                        </div>
                        <p className="text-xs text-[#646881]">{evaluation.modelAnswerOutline}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
