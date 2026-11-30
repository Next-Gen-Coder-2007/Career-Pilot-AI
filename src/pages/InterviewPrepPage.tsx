import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Layers,
  LogOut,
  Maximize2,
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
import { useAuth } from '@/hooks/useAuth';
import { useCareerPilot } from '@/context/CareerPilotContext';
import {
  evaluateInterviewAnswer,
  fetchInterviewHistory,
  finalizeLiveInterview,
  generateInterviewQuestions,
  sendLiveInterviewTurn,
  startLiveInterviewSession,
  type FinalInterviewReport,
  type InterviewHistoryItem,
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
import { CodeBlock } from '@/components/ui/code-block';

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

function rankNaturalVoice(v: SpeechSynthesisVoice): number {
  const n = `${v.name} ${v.voiceURI}`.toLowerCase();
  if (!v.lang.toLowerCase().startsWith('en')) return -100;
  let score = 0;
  if (n.includes('natural')) score += 50;
  if (n.includes('online')) score += 35;
  if (n.includes('google us english') || n.includes('google uk english')) score += 30;
  if (n.includes('andrew') || n.includes('aria') || n.includes('jenny') || n.includes('guy')) score += 20;
  if (n.includes('samantha') || n.includes('daniel')) score += 15;
  if (n.includes('david') || n.includes('zira') || n.includes('mark')) score -= 10;
  return score;
}

export function InterviewPrepPage() {
  const { user } = useAuth();
  const { role } = useCareerPilot();
  const [simMode, setSimMode] = useState<'live' | 'drill'>('live');
  const [focusArea, setFocusArea] = useState<InterviewFocusArea>('technical');
  const [interviewHistory, setInterviewHistory] = useState<InterviewHistoryItem[]>([]);

  // Live Interactive Voice/Chat/Code State
  const [liveSessionId, setLiveSessionId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<InterviewTurnMessage[]>([]);
  const [candidateTurnCount, setCandidateTurnCount] = useState(0);
  const [liveInput, setLiveInput] = useState('');
  const [codeDraft, setCodeDraft] = useState('// Write or paste your implementation / pseudocode here...\n');
  const [includeCode, setIncludeCode] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [canConclude, setCanConclude] = useState(false);
  const [finalReport, setFinalReport] = useState<FinalInterviewReport | null>(null);

  // Fullscreen state (matching Technical Assessment Suite)
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const supportsFullscreen =
    typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen);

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

  const enterFullscreen = async () => {
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen gate will prompt if gesture needed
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
    const onFsChange = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load natural voices for SpeechSynthesis
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const available = window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith('en'))
        .sort((a, b) => rankNaturalVoice(b) - rankNaturalVoice(a));
      setVoices(available);
      if (available.length > 0) {
        setSelectedVoiceURI((prev) => prev || available[0].voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const selectedVoice = useMemo(
    () => voices.find((v) => v.voiceURI === selectedVoiceURI) ?? voices[0] ?? null,
    [voices, selectedVoiceURI]
  );

  const speakText = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      if (selectedVoice) utterance.voice = selectedVoice;
      utterance.rate = 0.98;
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
    if (!user) return;
    let active = true;
    fetchInterviewHistory(user.uid).then((res) => {
      if (active && res.success && res.data) {
        setInterviewHistory(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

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

  const applyLatestPromptMode = (msg: InterviewTurnMessage) => {
    if (msg.responseMode === 'code') {
      setIncludeCode(true);
      if (msg.codeStarter) {
        setCodeDraft(msg.codeStarter);
      }
    } else {
      setIncludeCode(false);
    }
  };

  const handleStartLive = async () => {
    if (liveBusy) return;
    setLiveBusy(true);
    setFinalReport(null);
    setCanConclude(false);
    setCandidateTurnCount(0);
    setLiveInput('');
    setCodeDraft('// Write or paste your implementation / pseudocode here...\n');
    setIncludeCode(false);
    try {
      const res = await startLiveInterviewSession(role.slug, focusArea);
      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Unable to start live interview.');
        return;
      }
      setLiveSessionId(res.data.sessionId);
      setTranscript([res.data.firstMessage]);
      applyLatestPromptMode(res.data.firstMessage);
      void enterFullscreen();
      speakText(res.data.firstMessage.content);
      notify.success('Fullscreen AI Interview Room ready');
    } catch {
      notify.error('Unable to start live interview. Please retry.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleExitLive = async () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    recognitionRef.current?.stop();
    setIsListening(false);
    setIsSpeaking(false);
    setLiveSessionId(null);
    setTranscript([]);
    await exitFullscreen();
  };

  const handleSendLiveTurn = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!liveSessionId || liveBusy) return;
    const trimmed = liveInput.trim();
    const hasCode = includeCode && codeDraft.trim().length > 10;
    if (trimmed.length < 5 && !hasCode) {
      notify.error('Please speak, write a response, or submit code before sending.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const answerText = trimmed || 'Submitted code solution in the editor.';
    const userMsg: InterviewTurnMessage = {
      role: 'candidate',
      content: answerText,
      timestamp: new Date().toISOString(),
      ...(hasCode ? { codeSubmission: codeDraft.trim() } : {}),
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
        answerText,
        nextTurn,
        MAX_LIVE_TURNS,
        hasCode ? codeDraft.trim() : undefined
      );
      if (!res.success || !res.data) {
        notify.error(res.error?.message ?? 'Interviewer failed to respond.');
        return;
      }
      setTranscript(res.data.updatedTranscript);
      const latestAi = res.data.updatedTranscript[res.data.updatedTranscript.length - 1];
      if (latestAi?.role === 'interviewer') {
        applyLatestPromptMode(latestAi);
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
      setLiveSessionId(null);
      if (user) {
        const hist = await fetchInterviewHistory(user.uid);
        if (hist.success && hist.data) setInterviewHistory(hist.data);
      }
      await exitFullscreen();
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
  const latestAiPrompt = [...transcript].reverse().find((m) => m.role === 'interviewer');
  const inLiveFullscreen = Boolean(liveSessionId && transcript.length > 0 && !finalReport);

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
            <Badge className="border-white/15 bg-white/10 text-[#22D3EE]">
              Fullscreen AI Interview Room
            </Badge>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Interactive Interview Simulator
            </h2>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              Speak, write, or code live with a Principal AI Interviewer for{' '}
              <span className="font-semibold text-white">{role.title}</span>.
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
                Live Interview Room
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

      {/* LIVE INTERVIEW LAUNCHPAD OR FINAL SCORECARD */}
      {simMode === 'live' && !inLiveFullscreen && (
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
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setFinalReport(null)}
                      >
                        Past Interviews
                      </Button>
                      <Button size="sm" onClick={handleStartLive} isLoading={liveBusy}>
                        <RotateCcw className="h-4 w-4" /> Start New Interview
                      </Button>
                    </div>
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

              {finalReport.questionBreakdowns && finalReport.questionBreakdowns.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-[15px] font-semibold text-[#15162B]">
                    Question-by-Question Breakdown
                  </h3>
                  {finalReport.questionBreakdowns.map((item, idx) => (
                    <Card key={`${idx}-${item.question.slice(0, 24)}`}>
                      <CardContent className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#646881] tabular-nums">
                            Question {idx + 1}
                          </span>
                          <Badge
                            variant={
                              item.status === 'strong'
                                ? 'success'
                                : item.status === 'partial'
                                  ? 'primary'
                                  : item.status === 'skipped'
                                    ? 'warning'
                                    : 'error'
                            }
                            className="capitalize tabular-nums"
                          >
                            {item.status} ({item.score}%)
                          </Badge>
                        </div>

                        <p className="text-sm font-medium text-[#15162B]">{item.question}</p>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="rounded-lg border border-[#E6E8F2] bg-[#FAFAFF] p-3 text-xs">
                            <span className="font-semibold text-[#646881]">Your Answer: </span>
                            <span className="text-[#15162B]">
                              {item.candidateResponse || 'No response recorded'}
                            </span>
                          </div>
                          <div className="rounded-lg border border-[#16A34A]/25 bg-[#16A34A]/5 p-3 text-xs">
                            <span className="font-semibold text-[#16A34A]">Ideal Answer: </span>
                            <span className="text-[#15162B]">{item.idealAnswer}</span>
                          </div>
                        </div>

                        {item.codeSubmission && (
                          <CodeBlock code={item.codeSubmission} compact />
                        )}

                        <p className="text-xs leading-relaxed text-[#646881]">
                          <span className="font-semibold text-[#15162B]">Interviewer Feedback: </span>
                          {item.feedback}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <EmptyState
                icon={Bot}
                title={`Launch Fullscreen ${focusArea.replace('_', ' ')} AI Interview`}
                description="Enters a distraction-free fullscreen interview room where the AI speaks naturally, asks you to explain, write, or code solutions, and grades your complete session."
                actionLabel={liveBusy ? 'Connecting Interviewer...' : 'Enter Fullscreen Interview'}
                onAction={handleStartLive}
              />

              {interviewHistory.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Past Interview Records</CardTitle>
                    <CardDescription>
                      Click any past session to inspect every question, your answer, ideal answers, and score.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {interviewHistory.map((item) => (
                      <div
                        key={item.sessionId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E8F2] bg-[#FAFAFF] px-4 py-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="tabular-nums text-sm font-semibold text-[#15162B]">
                            {item.report.overallScore}%
                          </span>
                          <Badge variant="primary">{item.report.verdict}</Badge>
                          <span className="capitalize text-[#646881]">
                            {item.focusArea.replace('_', ' ')} ·{' '}
                            {item.report.questionBreakdowns?.length ?? 0} questions
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="tabular-nums text-[#646881]">
                            {new Date(item.completedAt).toLocaleDateString()}
                          </span>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => setFinalReport(item.report)}
                          >
                            View Report
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      {/* FULLSCREEN PROCTORED LIVE INTERVIEW ROOM (PORTALED TO BODY) */}
      {inLiveFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#FAFAFF] px-4 py-5 sm:px-8">
            <div className="mx-auto max-w-6xl space-y-4">
              {supportsFullscreen && !isBrowserFullscreen ? (
                <Card className="mx-auto mt-16 max-w-lg border-[#635BFF]/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Maximize2 className="h-5 w-5 text-[#635BFF]" />
                      Fullscreen Mode Required
                    </CardTitle>
                    <CardDescription>
                      To simulate a real distraction-free technical interview, please enter
                      fullscreen mode to continue.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3">
                    <Button variant="secondary" onClick={handleExitLive}>
                      Exit Interview
                    </Button>
                    <Button onClick={() => void enterFullscreen()}>
                      <Maximize2 className="h-4 w-4" /> Enter Fullscreen
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Top Room Control Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E8F2] bg-white px-4 py-3 shadow-sm">
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge variant="primary" className="tabular-nums">
                        Turn {Math.min(candidateTurnCount + 1, MAX_LIVE_TURNS)} / {MAX_LIVE_TURNS}
                      </Badge>
                      <div>
                        <p className="text-sm font-semibold text-[#15162B]">
                          {role.title} — Live {focusArea.replace('_', ' ')} Interview
                        </p>
                        <Progress
                          value={(candidateTurnCount / MAX_LIVE_TURNS) * 100}
                          ariaLabel="Interview progress"
                          className="mt-1 h-1.5 w-40"
                        />
                      </div>
                      {isSpeaking && (
                        <Badge variant="success" className="animate-pulse">
                          AI Speaking...
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {voices.length > 0 && (
                        <select
                          aria-label="Interviewer voice"
                          value={selectedVoiceURI}
                          onChange={(e) => setSelectedVoiceURI(e.target.value)}
                          className="h-8 max-w-[180px] truncate rounded-lg border border-[#E6E8F2] bg-[#FAFAFF] px-2 text-xs text-[#15162B]"
                        >
                          {voices.slice(0, 8).map((v) => (
                            <option key={v.voiceURI} value={v.voiceURI}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                      )}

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

                      <Button size="sm" variant="ghost" onClick={handleExitLive}>
                        <LogOut className="h-4 w-4" /> Exit
                      </Button>
                    </div>
                  </div>

                  {/* 2-Column Split: Conversation + Live Code Pad */}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                    {/* Left: Conversation Transcript & Voice/Text Input */}
                    <Card className="flex flex-col justify-between">
                      <CardContent className="space-y-4 p-5">
                        <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">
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
                                  {isAI ? (
                                    <Bot className="h-4 w-4" />
                                  ) : (
                                    <User className="h-4 w-4" />
                                  )}
                                </div>
                                <div className="max-w-[85%] space-y-2">
                                  <div
                                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                                      isAI
                                        ? 'border border-[#E6E8F2] bg-[#FAFAFF] text-[#15162B]'
                                        : 'bg-[#635BFF] text-white'
                                    }`}
                                  >
                                    {msg.content}
                                  </div>
                                  {msg.codeStarter && <CodeBlock code={msg.codeStarter} compact />}
                                  {msg.codeSubmission && (
                                    <CodeBlock code={msg.codeSubmission} compact />
                                  )}
                                </div>
                              </div>
                            );
                          })}
                          <div ref={chatEndRef} />
                        </div>

                        {canConclude ? (
                          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#635BFF]/25 bg-[#F1EEFF]/60 p-4 sm:flex-row">
                            <p className="text-xs font-medium text-[#15162B]">
                              Interview complete! Generate your detailed scorecard now.
                            </p>
                            <Button size="sm" onClick={handleFinishAndScore} isLoading={liveBusy}>
                              <Award className="h-4 w-4" /> Generate Final Score
                            </Button>
                          </div>
                        ) : (
                          <form
                            onSubmit={handleSendLiveTurn}
                            className="space-y-3 border-t border-[#E6E8F2] pt-4"
                          >
                            <Textarea
                              rows={3}
                              value={liveInput}
                              onChange={(e) => setLiveInput(e.target.value)}
                              placeholder={
                                isListening
                                  ? 'Listening... speak naturally into your microphone.'
                                  : 'Click Speak Answer to talk, or type your explanation here...'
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

                    {/* Right: Interactive Code & Architecture Pad */}
                    <Card className="overflow-hidden border-[#2A2C4E] bg-[#15162B] text-white">
                      <CardHeader className="flex flex-row items-center justify-between border-b border-[#2A2C4E] bg-[#1D1F3B] px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Code2 className="h-4 w-4 text-[#22D3EE]" />
                          <span className="text-xs font-semibold">
                            Live Code &amp; Scratchpad
                          </span>
                          {latestAiPrompt?.responseMode === 'code' && (
                            <Badge className="border-[#34D399]/40 bg-[#34D399]/20 text-[#34D399]">
                              Coding Requested
                            </Badge>
                          )}
                        </div>
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#CBD5E1]">
                          <input
                            type="checkbox"
                            checked={includeCode}
                            onChange={(e) => setIncludeCode(e.target.checked)}
                            className="accent-[#635BFF]"
                          />
                          Attach to reply
                        </label>
                      </CardHeader>
                      <CardContent className="p-0">
                        <textarea
                          value={codeDraft}
                          onChange={(e) => {
                            setCodeDraft(e.target.value);
                            if (!includeCode && e.target.value.trim().length > 20) {
                              setIncludeCode(true);
                            }
                          }}
                          spellCheck={false}
                          rows={18}
                          aria-label="Live code editor"
                          className="w-full resize-none bg-[#15162B] p-4 font-mono text-[13px] leading-relaxed text-[#34D399] placeholder:text-[#64748B] focus:outline-none"
                        />
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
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
