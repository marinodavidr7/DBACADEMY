import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  HelpCircle,
  ListChecks,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';

export interface UnifiedQuizOption {
  id: string;
  text: string;
}

export interface UnifiedQuizQuestion {
  id: string;
  prompt: string;
  options: UnifiedQuizOption[];
  correctIndexes: number[];
  multiple?: boolean;
  explanation?: string;
}

export interface KahootQuizEngineProps {
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  questions: UnifiedQuizQuestion[];
  passThreshold?: number; // e.g. 0.7 for module quiz, 1.0 or 0.7 for mini-quiz
  storageKey: string;
  defaultMode?: 'kahoot' | 'classic';
  defaultTimerSeconds?: number;
  startInLobby?: boolean;
  isMiniQuiz?: boolean;
  onComplete?: (result: {
    correctCount: number;
    totalCount: number;
    percentage: number;
    passed: boolean;
    points: number;
  }) => void;
}

interface StoredEngineState {
  answers: Record<string, number[]>;
  submitted: boolean;
  mode?: 'kahoot' | 'classic';
  points?: number;
  bestStreak?: number;
  bestScore?: number;
}

const TILE_THEMES = [
  {
    name: 'Triángulo',
    symbol: '▲',
    bg: 'bg-[#E21B3C] hover:bg-[#c81533] border-[#b0122c]',
    ring: 'ring-rose-300 dark:ring-rose-500/60',
    pill: 'bg-rose-950/30 text-white',
    badgeLight: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
  },
  {
    name: 'Rombo',
    symbol: '◆',
    bg: 'bg-[#1368CE] hover:bg-[#1058b0] border-[#0d4994]',
    ring: 'ring-blue-300 dark:ring-blue-500/60',
    pill: 'bg-blue-950/30 text-white',
    badgeLight: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
  },
  {
    name: 'Círculo',
    symbol: '●',
    bg: 'bg-[#C27803] hover:bg-[#a66502] border-[#8c5400]',
    ring: 'ring-amber-300 dark:ring-amber-500/60',
    pill: 'bg-amber-950/30 text-white',
    badgeLight: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  },
  {
    name: 'Cuadrado',
    symbol: '■',
    bg: 'bg-[#26890C] hover:bg-[#1f7209] border-[#185c06]',
    ring: 'ring-emerald-300 dark:ring-emerald-500/60',
    pill: 'bg-emerald-950/30 text-white',
    badgeLight: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
  },
  {
    name: 'Estrella',
    symbol: '★',
    bg: 'bg-[#7C3AED] hover:bg-[#6d28d9] border-[#5b21b6]',
    ring: 'ring-violet-300 dark:ring-violet-500/60',
    pill: 'bg-violet-950/30 text-white',
    badgeLight: 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800',
  },
  {
    name: 'Hexágono',
    symbol: '⬢',
    bg: 'bg-[#0891B2] hover:bg-[#0e7490] border-[#155e75]',
    ring: 'ring-cyan-300 dark:ring-cyan-500/60',
    pill: 'bg-cyan-950/30 text-white',
    badgeLight: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-200 dark:border-cyan-800',
  },
];

function playTone(kind: 'correct' | 'wrong' | 'finish', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const beep = (freq: number, start: number, dur: number, type: OscillatorType = 'triangle', vol = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(vol, now + start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur);
    };

    if (kind === 'correct') {
      beep(523.25, 0, 0.11);
      beep(659.25, 0.09, 0.14);
      beep(783.99, 0.18, 0.22);
    } else if (kind === 'wrong') {
      beep(240, 0, 0.16, 'sawtooth', 0.05);
      beep(190, 0.14, 0.24, 'sawtooth', 0.05);
    } else {
      beep(523.25, 0, 0.12);
      beep(659.25, 0.1, 0.12);
      beep(783.99, 0.2, 0.12);
      beep(1046.5, 0.3, 0.35);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    /* ignore audio errors */
  }
}

export function isQuizQuestionCorrect(
  q: UnifiedQuizQuestion,
  picked: number[] | undefined
): boolean {
  const chosen = [...new Set(picked ?? [])].sort((a, b) => a - b);
  const expected = [...new Set(q.correctIndexes)].sort((a, b) => a - b);
  if (chosen.length === 0 || chosen.length !== expected.length) return false;
  return chosen.every((val, i) => val === expected[i]);
}

function isTrueFalse(q: UnifiedQuizQuestion): boolean {
  if (q.multiple || q.options.length !== 2) return false;
  const labels = q.options.map((o) => o.text.trim().toLowerCase());
  return (
    (labels.includes('verdadero') && labels.includes('falso')) ||
    (labels.includes('true') && labels.includes('false'))
  );
}

function loadState(key: string): StoredEngineState | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredEngineState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      submitted: Boolean(parsed.submitted),
      mode: parsed.mode === 'classic' ? 'classic' : 'kahoot',
      points: typeof parsed.points === 'number' ? parsed.points : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
    };
  } catch {
    return null;
  }
}

function saveState(key: string, value: StoredEngineState) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export const KahootQuizEngine: React.FC<KahootQuizEngineProps> = ({
  title,
  subtitle,
  badgeLabel,
  questions,
  passThreshold = 0.7,
  storageKey,
  defaultMode = 'kahoot',
  defaultTimerSeconds = 20,
  startInLobby = true,
  isMiniQuiz = false,
  onComplete,
}) => {
  const savedInitial = useMemo(() => loadState(storageKey), [storageKey]);

  const [mode, setMode] = useState<'kahoot' | 'classic'>(savedInitial?.mode ?? defaultMode);
  const [phase, setPhase] = useState<'lobby' | 'play' | 'results'>(() => {
    if (savedInitial?.submitted) return 'results';
    return startInLobby && (savedInitial?.mode ?? defaultMode) === 'kahoot' ? 'lobby' : 'play';
  });

  const [answers, setAnswers] = useState<Record<string, number[]>>(savedInitial?.answers ?? {});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [timedOut, setTimedOut] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState<boolean>(savedInitial?.submitted ?? false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [classicView, setClassicView] = useState<'step' | 'all'>('step');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  const [timerEnabled, setTimerEnabled] = useState(true);
  const [timeLeft, setTimeLeft] = useState(defaultTimerSeconds);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [points, setPoints] = useState<number>(savedInitial?.points ?? 0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(savedInitial?.bestStreak ?? 0);
  const [bestScore, setBestScore] = useState<number>(savedInitial?.bestScore ?? 0);
  const [lastAwardedPoints, setLastAwardedPoints] = useState<number>(0);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const loaded = loadState(storageKey);
    const nextMode = loaded?.mode ?? defaultMode;
    setMode(nextMode);
    setAnswers(loaded?.answers ?? {});
    setSubmitted(loaded?.submitted ?? false);
    setPoints(loaded?.points ?? 0);
    setBestStreak(loaded?.bestStreak ?? 0);
    setBestScore(loaded?.bestScore ?? 0);
    setStreak(0);
    setRevealed({});
    setTimedOut({});
    setCurrentIdx(0);
    setTimeLeft(defaultTimerSeconds);
    setLastAwardedPoints(0);
    if (loaded?.submitted) {
      setPhase('results');
    } else {
      setPhase(startInLobby && nextMode === 'kahoot' ? 'lobby' : 'play');
    }
  }, [storageKey, defaultMode, defaultTimerSeconds, startInLobby]);

  const totalCount = questions.length;
  const safeIdx = Math.min(currentIdx, Math.max(0, totalCount - 1));
  const currentQ = questions[safeIdx];

  const answeredCount = useMemo(
    () => questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length,
    [questions, answers]
  );

  const correctCount = useMemo(
    () => questions.filter((q) => isQuizQuestionCorrect(q, answers[q.id])).length,
    [questions, answers]
  );

  const percentage = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const minToPass = Math.ceil(totalCount * passThreshold);
  const passed = totalCount > 0 && correctCount / totalCount >= passThreshold;

  useEffect(() => {
    if (totalCount === 0) return;
    saveState(storageKey, {
      answers,
      submitted,
      mode,
      points,
      bestStreak,
      bestScore,
    });
  }, [storageKey, answers, submitted, mode, points, bestStreak, bestScore, totalCount]);

  const isCurrentRevealed = currentQ ? Boolean(revealed[currentQ.id]) : false;

  // Countdown timer in Kahoot play mode
  useEffect(() => {
    if (mode !== 'kahoot' || phase !== 'play' || !timerEnabled || !currentQ || isCurrentRevealed) {
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, phase, timerEnabled, currentQ, isCurrentRevealed]);

  // Handle timeout when timer reaches 0
  useEffect(() => {
    if (
      mode === 'kahoot' &&
      phase === 'play' &&
      timerEnabled &&
      timeLeft === 0 &&
      currentQ &&
      !revealed[currentQ.id]
    ) {
      setRevealed((prev) => ({ ...prev, [currentQ.id]: true }));
      setTimedOut((prev) => ({ ...prev, [currentQ.id]: true }));
      setStreak(0);
      setLastAwardedPoints(0);
      playTone('wrong', soundEnabled);
    }
  }, [mode, phase, timerEnabled, timeLeft, currentQ, revealed, soundEnabled]);

  const finishQuiz = useCallback(
    (finalAnswers: Record<string, number[]>, finalPoints: number) => {
      const finalCorrect = questions.filter((q) =>
        isQuizQuestionCorrect(q, finalAnswers[q.id])
      ).length;
      const finalPct = totalCount > 0 ? Math.round((finalCorrect / totalCount) * 100) : 0;
      const finalPassed = totalCount > 0 && finalCorrect / totalCount >= passThreshold;

      setSubmitted(true);
      setPhase('results');
      setBestScore((prev) => Math.max(prev, finalCorrect));
      playTone('finish', soundEnabled);

      if (finalPassed && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(35);
        } catch {
          /* ignore */
        }
      }

      onCompleteRef.current?.({
        correctCount: finalCorrect,
        totalCount,
        percentage: finalPct,
        passed: finalPassed,
        points: finalPoints,
      });
    },
    [questions, totalCount, passThreshold, soundEnabled]
  );

  const evaluateQuestion = useCallback(
    (q: UnifiedQuizQuestion, pickedIndexes: number[]) => {
      const ok = isQuizQuestionCorrect(q, pickedIndexes);
      setRevealed((prev) => ({ ...prev, [q.id]: true }));

      if (ok) {
        const nextStreak = streak + 1;
        const speedBonus = timerEnabled
          ? Math.round((timeLeft / Math.max(1, defaultTimerSeconds)) * 500)
          : 250;
        const streakBonus = nextStreak > 1 ? Math.min(400, (nextStreak - 1) * 100) : 0;
        const gained = 1000 + speedBonus + streakBonus;
        setPoints((p) => p + gained);
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setLastAwardedPoints(gained);
        playTone('correct', soundEnabled);
      } else {
        setStreak(0);
        setLastAwardedPoints(0);
        playTone('wrong', soundEnabled);
      }
    },
    [streak, timerEnabled, timeLeft, defaultTimerSeconds, soundEnabled]
  );

  const handleKahootPick = useCallback(
    (q: UnifiedQuizQuestion, optIdx: number) => {
      if (revealed[q.id]) return;

      if (q.multiple) {
        setAnswers((prev) => {
          const curr = prev[q.id] ?? [];
          const exists = curr.includes(optIdx);
          const next = exists ? curr.filter((i) => i !== optIdx) : [...curr, optIdx];
          return { ...prev, [q.id]: next };
        });
        return;
      }

      const nextAnswers = { ...answers, [q.id]: [optIdx] };
      setAnswers(nextAnswers);
      evaluateQuestion(q, [optIdx]);
    },
    [revealed, answers, evaluateQuestion]
  );

  const handleConfirmMultiple = useCallback(() => {
    if (!currentQ || revealed[currentQ.id]) return;
    const picked = answers[currentQ.id] ?? [];
    if (picked.length === 0) return;
    evaluateQuestion(currentQ, picked);
  }, [currentQ, revealed, answers, evaluateQuestion]);

  const goNextKahoot = useCallback(() => {
    if (safeIdx < totalCount - 1) {
      setCurrentIdx(safeIdx + 1);
      setTimeLeft(defaultTimerSeconds);
      setLastAwardedPoints(0);
    } else {
      finishQuiz(answers, points);
    }
  }, [safeIdx, totalCount, defaultTimerSeconds, finishQuiz, answers, points]);

  const startFresh = (targetMode: 'kahoot' | 'classic' = mode) => {
    setMode(targetMode);
    setAnswers({});
    setRevealed({});
    setTimedOut({});
    setSubmitted(false);
    setCurrentIdx(0);
    setPoints(0);
    setStreak(0);
    setLastAwardedPoints(0);
    setTimeLeft(defaultTimerSeconds);
    setPhase('play');
  };

  const switchMode = (targetMode: 'kahoot' | 'classic') => {
    setMode(targetMode);
    if (submitted) {
      setPhase('results');
    } else {
      setPhase(targetMode === 'kahoot' && startInLobby && answeredCount === 0 ? 'lobby' : 'play');
      setTimeLeft(defaultTimerSeconds);
    }
  };

  // Keyboard shortcuts 1-4 and Enter/Space in Kahoot play mode
  useEffect(() => {
    if (mode !== 'kahoot' || phase !== 'play' || !currentQ) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (!revealed[currentQ.id]) {
        const num = Number(e.key);
        if (num >= 1 && num <= currentQ.options.length) {
          e.preventDefault();
          handleKahootPick(currentQ, num - 1);
        } else if ((e.key === 'Enter' || e.key === ' ') && currentQ.multiple) {
          if ((answers[currentQ.id]?.length ?? 0) > 0) {
            e.preventDefault();
            handleConfirmMultiple();
          }
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        goNextKahoot();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    mode,
    phase,
    currentQ,
    revealed,
    answers,
    handleKahootPick,
    handleConfirmMultiple,
    goNextKahoot,
  ]);

  if (totalCount === 0) return null;

  // Classic option toggle
  const toggleClassicOption = (q: UnifiedQuizQuestion, optIdx: number) => {
    if (submitted) return;
    setAnswers((prev) => {
      const current = prev[q.id] ?? [];
      if (q.multiple) {
        const exists = current.includes(optIdx);
        const next = exists ? current.filter((i) => i !== optIdx) : [...current, optIdx];
        return { ...prev, [q.id]: next };
      }
      return { ...prev, [q.id]: [optIdx] };
    });
  };

  const renderModeBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-5 bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] text-white border-b border-indigo-500/30">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <Zap className="w-3 h-3" />
            <span>{badgeLabel || (isMiniQuiz ? 'Mini-evaluación Kahoot!' : 'Evaluación Kahoot!')}</span>
          </span>
          <span className="text-[11px] font-mono text-slate-300">
            {totalCount} preguntas · Aprobación {Math.round(passThreshold * 100)}%
          </span>
        </div>
        <h3 className="mt-1 text-sm sm:text-base font-bold text-white leading-snug break-words">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          title={soundEnabled ? 'Silenciar efectos' : 'Activar sonidos'}
          aria-label={soundEnabled ? 'Silenciar efectos' : 'Activar sonidos'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 transition-colors"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>

        {mode === 'kahoot' && phase !== 'results' && (
          <button
            type="button"
            onClick={() => {
              setTimerEnabled((t) => !t);
              setTimeLeft(defaultTimerSeconds);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              timerEnabled
                ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{timerEnabled ? `${defaultTimerSeconds}s` : 'Sin reloj'}</span>
          </button>
        )}

        <div className="inline-flex rounded-lg border border-white/15 bg-black/30 p-0.5">
          <button
            type="button"
            onClick={() => switchMode('kahoot')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === 'kahoot'
                ? 'bg-[#F0B501] text-[#0B0B0E]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Zap className="w-3 h-3" />
            <span>Kahoot!</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('classic')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === 'classic'
                ? 'bg-white text-slate-900'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ListChecks className="w-3 h-3" />
            <span>Clásico</span>
          </button>
        </div>
      </div>
    </div>
  );

  // ==================== KAHOOT LOBBY ====================
  if (mode === 'kahoot' && phase === 'lobby') {
    return (
      <section
        aria-label={title}
        className="my-4 rounded-2xl border border-indigo-300/60 dark:border-indigo-900/60 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm"
      >
        {renderModeBar()}
        <div className="p-5 sm:p-7 bg-gradient-to-br from-slate-50 via-white to-indigo-50/50 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-indigo-950/30 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Desafío rápido</p>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{totalCount} preguntas</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Puntos &amp; Racha</p>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Velocidad + precisión</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Meta de aprobación</p>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {minToPass}/{totalCount} ({Math.round(passThreshold * 100)}%)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-medium">
                💡 Usa clic o las teclas <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">1</kbd>–<kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">4</kbd> para responder al instante.
              </span>
              {bestScore > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Trophy className="w-3 h-3" /> Récord: {bestScore}/{totalCount}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => startFresh('kahoot')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 px-6 py-3 text-sm font-bold text-white shadow-md transition-all active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>¡Comenzar Desafío!</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ==================== RESULTS / PODIUM ====================
  if (phase === 'results' || (mode === 'classic' && submitted)) {
    const reviewQuestions =
      reviewFilter === 'incorrect'
        ? questions.filter((q) => !isQuizQuestionCorrect(q, answers[q.id]))
        : questions;
    const incorrectTotal = totalCount - correctCount;

    return (
      <section
        aria-label={`Resultados de ${title}`}
        className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm"
      >
        {renderModeBar()}

        {/* Podium Hero */}
        <div
          className={`px-6 py-6 text-white ${
            passed
              ? 'bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800'
              : 'bg-gradient-to-br from-amber-600 via-orange-700 to-rose-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-white/15 backdrop-blur-xs shrink-0">
                {passed ? <Trophy className="w-7 h-7 text-amber-300" /> : <HelpCircle className="w-7 h-7 text-white" />}
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                  {passed ? '¡Misión cumplida!' : 'Sigue practicando'}
                </span>
                <h4 className="text-xl sm:text-2xl font-bold mt-0.5">
                  {passed
                    ? isMiniQuiz
                      ? '¡Mini-evaluación dominada!'
                      : '¡Evaluación aprobada!'
                    : `Obtuviste ${correctCount} de ${totalCount} (requieres ${minToPass})`}
                </h4>
                <p className="text-xs sm:text-sm opacity-90 mt-1">
                  {passed
                    ? 'Excelente dominio del contenido. Puedes revisar cada explicación abajo.'
                    : 'Revisa la retroalimentación de las preguntas que fallaste e inténtalo de nuevo.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => startFresh('kahoot')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 px-4 py-2.5 text-xs sm:text-sm font-bold shadow-xs transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jugar de nuevo</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-black/20 px-3.5 py-2.5">
              <p className="text-[11px] opacity-80">Aciertos</p>
              <p className="text-lg font-bold font-mono">{correctCount}/{totalCount}</p>
            </div>
            <div className="rounded-xl bg-black/20 px-3.5 py-2.5">
              <p className="text-[11px] opacity-80">Precisión</p>
              <p className="text-lg font-bold font-mono">{percentage}%</p>
            </div>
            <div className="rounded-xl bg-black/20 px-3.5 py-2.5">
              <p className="text-[11px] opacity-80">Puntos Kahoot!</p>
              <p className="text-lg font-bold font-mono text-amber-300">
                {points > 0 ? points.toLocaleString() : `${correctCount * 1000}`}
              </p>
            </div>
            <div className="rounded-xl bg-black/20 px-3.5 py-2.5">
              <p className="text-[11px] opacity-80">Mejor Racha</p>
              <p className="text-lg font-bold font-mono text-amber-200">
                🔥 x{Math.max(bestStreak, passed && bestStreak === 0 ? correctCount : bestStreak)}
              </p>
            </div>
          </div>
        </div>

        {/* Question Breakdown */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Revisión detallada
            </h4>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  reviewFilter === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Todas ({totalCount})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('incorrect')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  reviewFilter === 'incorrect'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Incorrectas ({incorrectTotal})
              </button>
            </div>
          </div>

          {reviewQuestions.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-4 text-sm font-medium text-emerald-800 dark:text-emerald-200">
              ¡Perfecto! No fallaste ninguna pregunta.
            </div>
          ) : (
            <div className="space-y-3">
              {reviewQuestions.map((q) => {
                const qIndex = questions.findIndex((x) => x.id === q.id);
                const picked = answers[q.id] ?? [];
                const ok = isQuizQuestionCorrect(q, picked);
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 ${
                      ok
                        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                        : 'border-rose-200 bg-rose-50/50 dark:border-rose-900/50 dark:bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {ok ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-slate-500 mr-1.5">{qIndex + 1}.</span>
                          {q.prompt}
                        </p>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {q.options.map((opt, oIdx) => {
                            const isPicked = picked.includes(oIdx);
                            const isRight = q.correctIndexes.includes(oIdx);
                            const symbol = TILE_THEMES[oIdx % TILE_THEMES.length].symbol;
                            return (
                              <span
                                key={opt.id || oIdx}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                                  isRight
                                    ? 'border-emerald-400 bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700 font-semibold'
                                    : isPicked
                                    ? 'border-rose-400 bg-rose-100/80 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700 line-through'
                                    : 'border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <span>{symbol}</span>
                                <span>{opt.text}</span>
                                {isRight && <Check className="w-3.5 h-3.5" />}
                              </span>
                            );
                          })}
                        </div>
                        {q.explanation && (
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                            <strong>Explicación:</strong> {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ==================== KAHOOT PLAY ARENA ====================
  if (mode === 'kahoot' && currentQ) {
    const picked = answers[currentQ.id] ?? [];
    const isRevealed = Boolean(revealed[currentQ.id]);
    const isTimedOut = Boolean(timedOut[currentQ.id]);
    const currentOk = isRevealed && isQuizQuestionCorrect(currentQ, picked);
    const vf = isTrueFalse(currentQ);
    const timerPct = timerEnabled
      ? Math.max(0, Math.round((timeLeft / Math.max(1, defaultTimerSeconds)) * 100))
      : 100;

    return (
      <section
        aria-label={title}
        className="my-4 rounded-2xl border border-indigo-300/70 dark:border-indigo-900/60 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm"
      >
        {renderModeBar()}

        {/* Telemetry & Timer Strip */}
        <div className="px-4 py-3 sm:px-5 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-lg bg-indigo-100 dark:bg-indigo-950/70 px-2.5 py-1 text-xs font-mono font-bold text-indigo-800 dark:text-indigo-200">
                Pregunta {safeIdx + 1} / {totalCount}
              </span>
              {currentQ.multiple && (
                <span className="inline-flex items-center rounded-lg bg-violet-100 dark:bg-violet-950/70 px-2 py-1 text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                  Selección múltiple
                </span>
              )}
              {vf && (
                <span className="inline-flex items-center rounded-lg bg-amber-100 dark:bg-amber-950/70 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                  Verdadero / Falso
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                  streak >= 2
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${streak >= 2 ? 'text-orange-500' : ''}`} />
                <span>x{streak}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 dark:bg-slate-800 text-amber-300 px-3 py-1 text-xs font-mono font-bold">
                <Award className="w-3.5 h-3.5" />
                {points.toLocaleString()} pts
              </span>

              {timerEnabled && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-mono font-bold ${
                    timeLeft <= 5 && !isRevealed
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 animate-pulse'
                      : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {timeLeft}s
                </span>
              )}
            </div>
          </div>

          {/* Segmented progress + countdown */}
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${totalCount}, minmax(0, 1fr))` }}>
            {questions.map((qItem, idx) => {
              const qRev = Boolean(revealed[qItem.id]);
              const qOk = qRev && isQuizQuestionCorrect(qItem, answers[qItem.id]);
              const isCurr = idx === safeIdx;
              return (
                <div
                  key={qItem.id}
                  className={`h-1.5 rounded-full transition-colors ${
                    qRev
                      ? qOk
                        ? 'bg-emerald-500'
                        : 'bg-rose-500'
                      : isCurr
                      ? 'bg-indigo-600 dark:bg-indigo-400'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              );
            })}
          </div>

          {timerEnabled && !isRevealed && (
            <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 linear ${
                  timeLeft <= 5
                    ? 'bg-rose-500'
                    : timeLeft <= 10
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          )}
        </div>

        {/* Question Prompt & Kahoot 2x2 Grid */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 text-center">
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {currentQ.prompt}
            </p>
            {!isRevealed && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {currentQ.multiple
                  ? 'Selecciona todas las opciones correctas y pulsa Confirmar'
                  : `Elige una respuesta (o presiona 1–${currentQ.options.length})`}
              </p>
            )}
          </div>

          <div
            className={`grid gap-3 ${
              vf ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {currentQ.options.map((opt, optIdx) => {
              const theme = TILE_THEMES[optIdx % TILE_THEMES.length];
              const isSelected = picked.includes(optIdx);
              const isRight = currentQ.correctIndexes.includes(optIdx);

              let extraCls = '';
              if (isRevealed) {
                if (isRight) {
                  extraCls = 'ring-4 ring-emerald-400 dark:ring-emerald-300 scale-[1.01]';
                } else if (isSelected && !isRight) {
                  extraCls = 'ring-4 ring-rose-300 opacity-85';
                } else {
                  extraCls = 'opacity-35 saturate-50';
                }
              } else if (isSelected) {
                extraCls = `ring-4 ${theme.ring} scale-[1.01]`;
              }

              return (
                <button
                  key={opt.id || optIdx}
                  type="button"
                  disabled={isRevealed}
                  onClick={() => handleKahootPick(currentQ, optIdx)}
                  aria-pressed={isSelected}
                  className={`group relative rounded-xl border-b-4 ${theme.bg} text-white px-4 py-3.5 sm:py-4 text-left flex items-center gap-3 shadow-sm transition-all active:translate-y-0.5 disabled:cursor-default ${extraCls}`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${theme.pill} font-bold text-base shrink-0`}
                    aria-hidden="true"
                  >
                    {theme.symbol}
                  </span>
                  <span className="flex-1 text-sm sm:text-[15px] font-semibold leading-snug break-words">
                    {opt.text}
                  </span>
                  <span className="shrink-0 flex items-center gap-1">
                    {!isRevealed && currentQ.multiple && isSelected && (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white text-slate-900">
                        <Check className="w-4 h-4" />
                      </span>
                    )}
                    {isRevealed && isRight && (
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white text-emerald-700 shadow-xs">
                        <CheckCircle2 className="w-5 h-5" />
                      </span>
                    )}
                    {isRevealed && isSelected && !isRight && (
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white text-rose-700 shadow-xs">
                        <XCircle className="w-5 h-5" />
                      </span>
                    )}
                    {!isRevealed && (
                      <span className="hidden sm:inline-flex items-center justify-center w-5 h-5 rounded bg-black/20 text-[10px] font-mono opacity-75">
                        {optIdx + 1}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {currentQ.multiple && !isRevealed && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={picked.length === 0}
                onClick={handleConfirmMultiple}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Confirmar respuesta ({picked.length})</span>
              </button>
            </div>
          )}

          {/* Instant Feedback & Next */}
          {isRevealed && (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                currentOk
                  ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-800 dark:bg-emerald-950/35'
                  : 'border-rose-300 bg-rose-50/90 dark:border-rose-800 dark:bg-rose-950/35'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {currentOk ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <span
                    className={`text-sm sm:text-base font-bold ${
                      currentOk
                        ? 'text-emerald-900 dark:text-emerald-200'
                        : 'text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {currentOk
                      ? `¡Correcto! +${lastAwardedPoints.toLocaleString()} pts${streak >= 2 ? ` · 🔥 Racha x${streak}` : ''}`
                      : isTimedOut
                      ? '⏱️ ¡Se acabó el tiempo!'
                      : 'Respuesta incorrecta'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={goNextKahoot}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 px-4 py-2 text-xs sm:text-sm font-bold transition-opacity"
                >
                  <span>
                    {safeIdx < totalCount - 1 ? 'Siguiente pregunta' : 'Ver resultados'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {currentQ.explanation && (
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <strong>Explicación:</strong> {currentQ.explanation}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ==================== CLASSIC EXAM MODE ====================
  const visibleQuestions = classicView === 'all' ? questions : [questions[safeIdx]];

  return (
    <section
      aria-label={title}
      className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm"
    >
      {renderModeBar()}

      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {answeredCount}/{totalCount}
            </span>
            <span>respondidas</span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setClassicView('step')}
              className={`px-3 py-1 rounded-md font-semibold ${
                classicView === 'step'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Paso a paso
            </button>
            <button
              type="button"
              onClick={() => setClassicView('all')}
              className={`px-3 py-1 rounded-md font-semibold ${
                classicView === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Ver todas ({totalCount})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const hasAns = (answers[q.id]?.length ?? 0) > 0;
            const isCurr = classicView === 'step' && safeIdx === idx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setClassicView('step');
                  setCurrentIdx(idx);
                }}
                className={`h-9 min-w-[36px] px-2.5 rounded-lg border text-xs font-mono font-bold transition-colors ${
                  isCurr
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : hasAns
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-200'
                    : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {visibleQuestions.map((q) => {
            const qIndex = questions.findIndex((x) => x.id === q.id);
            const picked = answers[q.id] ?? [];
            return (
              <div key={q.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-2">
                    {qIndex + 1}.
                  </span>
                  {q.prompt}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = picked.includes(optIdx);
                    const theme = TILE_THEMES[optIdx % TILE_THEMES.length];
                    return (
                      <label
                        key={opt.id || optIdx}
                        className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 dark:border-indigo-500'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <input
                          type={q.multiple ? 'checkbox' : 'radio'}
                          name={`classic-${storageKey}-${q.id}`}
                          checked={isSelected}
                          onChange={() => toggleClassicOption(q, optIdx)}
                          className="sr-only"
                        />
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border text-xs font-bold shrink-0 ${theme.badgeLight}`}
                        >
                          {theme.symbol}
                        </span>
                        <span className="flex-1 text-slate-800 dark:text-slate-200">{opt.text}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 dark:border-slate-800 pt-3">
          {classicView === 'step' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>
              <button
                type="button"
                disabled={safeIdx >= totalCount - 1}
                onClick={() => setCurrentIdx((i) => Math.min(totalCount - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-500">Mostrando {totalCount} preguntas</span>
          )}

          <button
            type="button"
            disabled={answeredCount === 0}
            onClick={() => finishQuiz(answers, 0)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors ml-auto"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Calificar evaluación ({answeredCount}/{totalCount})</span>
          </button>
        </div>
      </div>
    </section>
  );
};
