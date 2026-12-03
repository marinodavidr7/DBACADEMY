import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, ChevronLeft, ChevronRight, Clock, Flag, RotateCcw, Send, ShieldCheck, XCircle } from 'lucide-react';
import type { CncsExam, CncsExamQuestion } from '../utils/cncsExamParser';

type Phase = 'intro' | 'exam' | 'summary' | 'review';
type QStatus = 'current' | 'answered' | 'marked' | 'unanswered' | 'answered-marked';

export interface CncsExamAttempt {
  examKey: string;
  score: number;
  total: number;
  passed: boolean;
  answers: Record<number, string>;
  marked: number[];
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
}

interface Props {
  exam: CncsExam;
  examKey: string; // stable key for storage (courseId+lessonId)
  studentName?: string;
  onAttemptSaved?: (attempt: CncsExamAttempt) => void;
}

function fmtTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function statusOf(qNum: number, current: number, answers: Record<number, string>, marked: Set<number>): QStatus {
  if (qNum === current) return 'current';
  const answered = !!answers[qNum];
  const isMarked = marked.has(qNum);
  if (answered && isMarked) return 'answered-marked';
  if (answered) return 'answered';
  if (isMarked) return 'marked';
  return 'unanswered';
}

function statusClass(s: QStatus): string {
  switch (s) {
    case 'current': return 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-300';
    case 'answered': return 'bg-emerald-600 text-white border-emerald-600';
    case 'answered-marked': return 'bg-amber-500 text-white border-amber-500';
    case 'marked': return 'bg-amber-100 text-amber-800 border-amber-400 dark:bg-amber-950/50 dark:text-amber-300';
    case 'unanswered': return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
  }
}

function loadAttempts(key: string): CncsExamAttempt[] {
  try {
    const raw = localStorage.getItem(`cncs_exam_attempts_${key}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function saveAttemptLocal(key: string, attempt: CncsExamAttempt) {
  const prev = loadAttempts(key);
  prev.push(attempt);
  localStorage.setItem(`cncs_exam_attempts_${key}`, JSON.stringify(prev));
}

export const CncsExamPlayer: React.FC<Props> = ({ exam, examKey, studentName, onAttemptSaved }) => {
  const [phase, setPhase] = useState<Phase>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [timeLeft, setTimeLeft] = useState(exam.timeMinutes * 60);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [finishedAttempt, setFinishedAttempt] = useState<CncsExamAttempt | null>(null);
  const [attempts, setAttempts] = useState<CncsExamAttempt[]>(() => loadAttempts(examKey));
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');
  const timerRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  const questions = exam.questions;
  const currentQ = questions[currentIdx];
  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const markedCount = marked.size;
  const unansweredCount = total - answeredCount;

  const bestAttempt = useMemo(() => {
    if (attempts.length === 0) return null;
    return attempts.reduce((best, a) => (a.score > best.score ? a : best), attempts[0]);
  }, [attempts]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  const submitExam = useCallback((auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    stopTimer();
    const finish = new Date();
    let score = 0;
    for (const q of questions) {
      if (answers[q.number] && answers[q.number] === q.correctLetter) score++;
    }
    const attempt: CncsExamAttempt = {
      examKey,
      score,
      total,
      passed: score >= exam.passScore,
      answers: { ...answers },
      marked: Array.from(marked),
      startedAt: startedAt || finish.toISOString(),
      finishedAt: finish.toISOString(),
      durationSeconds: Math.max(0, exam.timeMinutes * 60 - timeLeft),
    };
    saveAttemptLocal(examKey, attempt);
    setAttempts(loadAttempts(examKey));
    setFinishedAttempt(attempt);
    setPhase('review');
    onAttemptSaved?.(attempt);
    if (auto) { /* already submitted */ }
  }, [answers, exam.passScore, exam.timeMinutes, examKey, marked, onAttemptSaved, questions, startedAt, stopTimer, timeLeft]);

  useEffect(() => {
    if (phase !== 'exam') return;
    submittedRef.current = false;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerRef.current!);
          timerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return stopTimer;
  }, [phase, stopTimer]);

  useEffect(() => {
    if (phase === 'exam' && timeLeft === 0 && !submittedRef.current) {
      submitExam(true);
    }
  }, [phase, timeLeft, submitExam]);

  const startExam = () => {
    setAnswers({});
    setMarked(new Set());
    setCurrentIdx(0);
    setTimeLeft(exam.timeMinutes * 60);
    setStartedAt(new Date().toISOString());
    setFinishedAttempt(null);
    submittedRef.current = false;
    setPhase('exam');
  };

  const selectAnswer = (qNum: number, letter: string) => {
    if (phase !== 'exam') return;
    setAnswers((prev) => ({ ...prev, [qNum]: letter }));
  };

  const toggleMark = (qNum: number) => {
    if (phase !== 'exam') return;
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(qNum)) next.delete(qNum); else next.add(qNum);
      return next;
    });
  };

  const goTo = (idx: number) => setCurrentIdx(Math.max(0, Math.min(total - 1, idx)));

  // INTRO
  if (phase === 'intro') {
    const passPct = Math.round((exam.passScore / Math.max(1, total)) * 100);
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm">
        <div className="bg-gradient-to-br from-[#070B14] via-[#0F172A] to-cyan-950 px-6 py-6 text-white border-b border-cyan-500/20">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Evaluación de Ciberseguridad</span>
          </div>
          <h3 className="mt-2.5 text-xl sm:text-2xl font-bold tracking-tight">{exam.title || 'Cuestionario'}</h3>
          <p className="mt-1 text-sm text-slate-300">
            {total} preguntas · {exam.timeMinutes} minutos · Aprobación mínima: {exam.passScore}/{total} ({passPct}%)
          </p>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
              <p className="text-slate-500 dark:text-slate-400 text-xs">Preguntas</p>
              <p className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5">{total}</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
              <p className="text-slate-500 dark:text-slate-400 text-xs">Tiempo límite</p>
              <p className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5">{exam.timeMinutes} min</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
              <p className="text-slate-500 dark:text-slate-400 text-xs">Nota de aprobación</p>
              <p className="text-lg font-bold font-mono text-cyan-700 dark:text-cyan-400 mt-0.5">
                {exam.passScore}/{total} ({passPct}%)
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-4 text-sm text-amber-900 dark:text-amber-200">
            <p className="font-bold">Instrucciones del examen</p>
            <ul className="mt-1.5 list-disc pl-5 space-y-1 text-xs leading-relaxed">
              <li>Responde las {total} preguntas. Puedes navegar libremente y marcar preguntas para revisarlas antes de entregar.</li>
              <li>El temporizador inicia al pulsar &ldquo;Comenzar examen&rdquo;. Al llegar a 00:00 se envía automáticamente.</li>
              <li>Antes de finalizar verás un resumen con preguntas sin contestar y marcadas.</li>
              <li>Se conserva tu puntuación más alta entre intentos.</li>
            </ul>
          </div>
          {bestAttempt && (
            <div
              className={`rounded-xl border p-4 text-sm flex items-center justify-between gap-3 ${
                bestAttempt.passed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <div>
                <p className="font-bold flex items-center gap-1.5">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>
                    Mejor intento: {bestAttempt.score}/{bestAttempt.total} (
                    {Math.round((bestAttempt.score / bestAttempt.total) * 100)}%)
                  </span>
                </p>
                <p className="text-xs mt-0.5 opacity-80">
                  {bestAttempt.passed ? 'Aprobado' : 'No aprobado'} · Intentos realizados: {attempts.length}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={startExam}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Comenzar examen</span>
          </button>
        </div>
      </div>
    );
  }

  // SUMMARY
  if (phase === 'summary') {
    const unanswered = questions.filter((q) => !answers[q.number]);
    const markedList = questions.filter((q) => marked.has(q.number));
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Resumen antes de entregar</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Revisa tu intento antes de enviarlo.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 px-3 py-1.5 text-sm font-mono font-bold text-cyan-800 dark:text-cyan-300">
            <Clock className="w-4 h-4" />
            {fmtTime(timeLeft)}
          </span>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 text-center">
              <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{answeredCount}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">Contestadas</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3.5 text-center">
              <p className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-200">{unansweredCount}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">Sin contestar</p>
            </div>
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 text-center">
              <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">{markedCount}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">Marcadas</p>
            </div>
          </div>
          {unanswered.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/25 dark:border-amber-800 p-4 text-sm">
              <p className="font-bold text-amber-900 dark:text-amber-200">Sin contestar ({unanswered.length}):</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {unanswered.map((q) => (
                  <button
                    key={q.number}
                    type="button"
                    onClick={() => {
                      setPhase('exam');
                      goTo(questions.findIndex((x) => x.number === q.number));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-mono font-bold hover:bg-amber-100"
                  >
                    #{q.number}
                  </button>
                ))}
              </div>
            </div>
          )}
          {markedList.length > 0 && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50 dark:bg-cyan-950/25 dark:border-cyan-800 p-4 text-sm">
              <p className="font-bold text-cyan-900 dark:text-cyan-200">Marcadas para revisar ({markedList.length}):</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {markedList.map((q) => (
                  <button
                    key={q.number}
                    type="button"
                    onClick={() => {
                      setPhase('exam');
                      goTo(questions.findIndex((x) => x.number === q.number));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-700 text-xs font-mono font-bold hover:bg-cyan-100"
                  >
                    #{q.number}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPhase('exam')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Volver al examen
            </button>
            <button
              type="button"
              onClick={() => submitExam(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs"
            >
              <Send className="w-4 h-4" /> Entregar examen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // REVIEW
  if (phase === 'review' && finishedAttempt) {
    const a = finishedAttempt;
    const pct = Math.round((a.score / Math.max(1, a.total)) * 100);
    const unansweredTotal = a.total - Object.keys(a.answers).length;
    const incorrectTotal = a.total - a.score - unansweredTotal;
    const visibleQuestions =
      reviewFilter === 'incorrect'
        ? questions.filter((q) => a.answers[q.number] !== q.correctLetter)
        : questions;

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm">
        <div
          className={`px-6 py-6 text-white ${
            a.passed
              ? 'bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-900'
              : 'bg-gradient-to-br from-rose-700 via-rose-800 to-slate-900'
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider opacity-85">Resultado del intento</p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="text-2xl sm:text-3xl font-bold">{a.passed ? '¡Aprobado!' : 'No aprobado'}</h3>
            <span className="text-2xl sm:text-3xl font-mono font-bold">{pct}%</span>
          </div>
          <p className="mt-1 text-sm opacity-90">
            {a.score} de {a.total} correctas · Mínimo para aprobar: {exam.passScore}/{a.total} (
            {Math.round((exam.passScore / Math.max(1, a.total)) * 100)}%)
          </p>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-center">
              <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{a.score}</p>
              <p className="text-xs text-slate-500">Correctas</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-center">
              <p className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400">{incorrectTotal}</p>
              <p className="text-xs text-slate-500">Incorrectas</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-center">
              <p className="text-xl font-bold font-mono text-slate-600 dark:text-slate-300">{unansweredTotal}</p>
              <p className="text-xs text-slate-500">Sin contestar</p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-center">
              <p className="text-xl font-bold font-mono text-cyan-600 dark:text-cyan-400">{fmtTime(a.durationSeconds)}</p>
              <p className="text-xs text-slate-500">Tiempo usado</p>
            </div>
          </div>

          {bestAttempt && (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Mejor nota registrada: <span className="font-bold font-mono">{bestAttempt.score}/{bestAttempt.total}</span> ({attempts.length} intento{attempts.length !== 1 ? 's' : ''}).
            </p>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-slate-900 dark:text-slate-100">Revisión de preguntas</h4>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    reviewFilter === 'all'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Todas ({questions.length})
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
                  Por corregir ({incorrectTotal + unansweredTotal})
                </button>
              </div>
            </div>

            {visibleQuestions.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20 p-4 text-sm text-emerald-800 dark:text-emerald-200 font-medium">
                ¡No tienes preguntas incorrectas ni sin contestar!
              </div>
            ) : (
              visibleQuestions.map((q) => {
                const userAns = a.answers[q.number];
                const isCorrect = userAns === q.correctLetter;
                const isUnanswered = !userAns;
                return (
                  <div
                    key={q.number}
                    className={`rounded-xl border p-4 ${
                      isCorrect
                        ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                        : isUnanswered
                        ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40'
                        : 'border-rose-200 bg-rose-50/50 dark:border-rose-900/50 dark:bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : isUnanswered ? (
                        <AlertTriangle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-slate-500 mr-1.5">{q.number}.</span>
                          {q.prompt}
                        </p>
                        <div className="mt-2 space-y-1 text-sm">
                          {q.options.map((opt) => {
                            const isUser = userAns === opt.letter;
                            const isRight = q.correctLetter === opt.letter;
                            let cls = 'text-slate-600 dark:text-slate-300';
                            if (isRight) cls = 'text-emerald-700 dark:text-emerald-300 font-semibold';
                            if (isUser && !isRight) cls = 'text-rose-700 dark:text-rose-300 font-semibold line-through';
                            return (
                              <div key={opt.letter} className={cls}>
                                {opt.letter}) {opt.text} {isRight ? ' ✓' : ''}
                                {isUser && !isRight ? ' (tu respuesta)' : ''}
                                {isUser && isRight ? ' (tu respuesta)' : ''}
                              </div>
                            );
                          })}
                        </div>
                        {!isCorrect && (
                          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                            Respuesta correcta:{' '}
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {q.correctLetter}
                            </span>
                          </p>
                        )}
                        {q.explanation && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            <span className="font-semibold">Explicación:</span> {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={startExam}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reintentar examen</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // EXAM
  const q = currentQ;
  const userAnswer = answers[q.number];
  const isMarked = marked.has(q.number);
  const timerDanger = timeLeft <= 300; // 5 min
  const examProgressPct = Math.round((answeredCount / Math.max(1, total)) * 100);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-sm">
      {/* Top bar */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Evaluación · {exam.title}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Pregunta {currentIdx + 1} de {total}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-mono font-bold ${
                timerDanger
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              {fmtTime(timeLeft)}
            </div>
            <button
              type="button"
              onClick={() => setPhase('summary')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition-colors"
            >
              <Send className="w-3.5 h-3.5" /> Entregar
            </button>
          </div>
        </div>
        <div className="h-1 w-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${examProgressPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px]">
        {/* Question area */}
        <div className="p-5 sm:p-6 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-4">
            <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
              Pregunta {q.number}
            </span>
            <button
              type="button"
              onClick={() => toggleMark(q.number)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${
                isMarked
                  ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
              }`}
            >
              <Flag className="w-3.5 h-3.5" /> {isMarked ? 'Marcada para revisar' : 'Marcar para revisar'}
            </button>
          </div>

          <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100 mb-5">{q.prompt}</p>

          <div className="space-y-2.5" role="radiogroup" aria-label={`Pregunta ${q.number}`}>
            {q.options.map((opt) => {
              const selected = userAnswer === opt.letter;
              return (
                <label
                  key={opt.letter}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    selected
                      ? 'border-cyan-500 bg-cyan-50/80 dark:bg-cyan-950/35 dark:border-cyan-500'
                      : 'border-slate-200 hover:border-cyan-300 hover:bg-slate-50 dark:border-slate-700/80 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name={`cncs-q-${q.number}`}
                    checked={selected}
                    onChange={() => selectAnswer(q.number, opt.letter)}
                    className="sr-only"
                  />
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono text-xs font-bold shrink-0 ${
                      selected
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {opt.letter}
                  </span>
                  <span className="text-sm text-slate-800 dark:text-slate-200 flex-1">{opt.text}</span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => goTo(currentIdx - 1)}
              disabled={currentIdx === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>
            <span className="text-xs font-mono text-slate-500">
              {answeredCount}/{total} contestadas
            </span>
            {currentIdx < total - 1 ? (
              <button
                type="button"
                onClick={() => goTo(currentIdx + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPhase('summary')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Resumen <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation panel */}
        <div className="border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-900/40">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Navegación
          </p>
          <div className="grid grid-cols-5 gap-1.5 mb-4">
            {questions.map((qq, idx) => {
              const s = statusOf(qq.number, q.number, answers, marked);
              return (
                <button
                  key={qq.number}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`h-9 rounded-lg border text-xs font-mono font-bold transition-colors ${statusClass(s)}`}
                  title={`Pregunta ${qq.number}`}
                >
                  {qq.number}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2"><span className="w-4 h-4 rounded border bg-emerald-600 border-emerald-600 inline-block" /> Contestada</div>
            <div className="flex items-center gap-2"><span className="w-4 h-4 rounded border bg-slate-100 border-slate-300 dark:bg-slate-800 dark:border-slate-600 inline-block" /> Sin contestar</div>
            <div className="flex items-center gap-2"><span className="w-4 h-4 rounded border bg-amber-100 border-amber-400 dark:bg-amber-950/50 inline-block" /> Marcada para revisar</div>
            <div className="flex items-center gap-2"><span className="w-4 h-4 rounded border bg-amber-500 border-amber-500 inline-block" /> Contestada y marcada</div>
            <div className="flex items-center gap-2"><span className="w-4 h-4 rounded border bg-blue-600 border-blue-600 inline-block" /> Actual</div>
          </div>
        </div>
      </div>
    </div>
  );
};
