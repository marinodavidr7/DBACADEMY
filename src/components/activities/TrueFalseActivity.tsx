import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Timer, Zap } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props {
  activity: Extract<LessonActivity, { type: 'true-false' }>;
  userId: string; courseId: string; lessonId: string;
}

export const TrueFalseActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const duration = cfg.durationSec ?? 60;
  const items = useMemo(() => {
    const arr = [...(cfg.items || [])];
    if (cfg.shuffle !== false) for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }, [cfg.items, cfg.shuffle]);
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number>(duration);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [last, setLast] = useState<{ ok: boolean; explanation: string } | null>(null);
  const timerRef = useRef<number | null>(null);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);
  useEffect(() => {
    if (phase !== 'play') return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => setTimeLeft(t => { if (t <= 1) { window.clearInterval(timerRef.current!); setPhase('done'); return 0; } return t - 1; }), 1000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [phase]);

  const finish = (finalCorrect: number, finalAnswered: number, finalBest: number) => {
    const pct = finalAnswered > 0 ? Math.round((finalCorrect / finalAnswered) * 100) : 0;
    const xp = finalCorrect * (cfg.pointsPerCorrect ?? 5) + Math.floor(finalBest / (cfg.streakBonusEvery ?? 5)) * (cfg.streakBonusPoints ?? 10);
    const prevXp = prev?.xpEarned ?? 0;
    if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
    saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: pct >= (activity.passingScore ?? 60) ? 'completed' : 'failed', bestScore: Math.max(prev?.bestScore ?? 0, pct), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), completedAt: pct >= (activity.passingScore ?? 60) ? new Date().toISOString() : prev?.completedAt, updatedAt: new Date().toISOString() });
  };

  useEffect(() => { if (phase === 'done') finish(correct, answered, bestStreak); }, [phase]); // eslint-disable-line

  const answer = (val: boolean) => {
    if (phase !== 'play') return;
    const cur = items[idx % items.length];
    const ok = cur.correct === val;
    const nextCorrect = correct + (ok ? 1 : 0);
    const nextStreak = ok ? streak + 1 : 0;
    const nextBest = Math.max(bestStreak, nextStreak);
    const nextAnswered = answered + 1;
    setCorrect(nextCorrect); setStreak(nextStreak); setBestStreak(nextBest); setAnswered(nextAnswered);
    setLast({ ok, explanation: cur.explanation });
    const nextIdx = idx + 1;
    if (nextIdx >= items.length) { setPhase('done'); }
    else setIdx(nextIdx);
  };

  const restart = () => { setPhase('ready'); setIdx(0); setTimeLeft(duration); setCorrect(0); setStreak(0); setBestStreak(0); setAnswered(0); setLast(null); };

  const cur = items[idx % items.length];

  return (
    <section className="my-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-slate-900 p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Ronda relámpago V/F'}</h3>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800"><Timer className="w-3.5 h-3.5" />{timeLeft}s</span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"><Zap className="w-3.5 h-3.5" />{streak}</span>
        </div>
      </div>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">{activity.instructions}</p>}

      {phase === 'ready' && (
        <div className="text-center py-6">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{items.length} afirmaciones · {duration} segundos. Responde lo más rápido que puedas.</p>
          <button type="button" onClick={() => setPhase('play')} className="px-5 py-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold">Comenzar</button>
        </div>
      )}

      {phase === 'play' && cur && (
        <div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-5 text-center min-h-[120px] flex items-center justify-center">
            <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100">{cur.statement}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button type="button" onClick={() => answer(true)} className="py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-bold focus:outline-none focus:ring-4 focus:ring-emerald-300">VERDADERO</button>
            <button type="button" onClick={() => answer(false)} className="py-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-lg font-bold focus:outline-none focus:ring-4 focus:ring-red-300">FALSO</button>
          </div>
          {last && (
            <div className={`mt-3 text-sm rounded-lg p-3 ${last.ok ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-200'}`}>
              <span className="font-semibold inline-flex items-center gap-1">{last.ok ? <><CheckCircle2 className="w-4 h-4" />Correcto</> : <><XCircle className="w-4 h-4" />Incorrecto</>}</span>
              <span className="ml-2">{last.explanation}</span>
            </div>
          )}
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">{answered}/{items.length} respondidas · {correct} correctas</div>
        </div>
      )}

      {phase === 'done' && (
        <div className="text-center py-6">
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{correct}/{answered} correctas</p>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">Mejor racha: {bestStreak} · XP: {correct * (cfg.pointsPerCorrect ?? 5)}</p>
          <button type="button" onClick={restart} className="mt-4 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold">Jugar otra vez</button>
        </div>
      )}
    </section>
  );
};
