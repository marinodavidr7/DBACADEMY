import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'memory-match' }>; userId: string; courseId: string; lessonId: string; }

function shuffle<T>(a: T[]) { const r=[...a]; for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];} return r; }

export const MemoryMatchActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const pairs = cfg.pairs || [];
  const build = () => shuffle(pairs.flatMap(p => [{ key: `${p.id}-c`, pairId: p.id, text: p.concept }, { key: `${p.id}-e`, pairId: p.id, text: p.example }]));
  const [cards, setCards] = useState(build);
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [attempts, setAttempts] = useState(0);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  const flip = (key: string) => {
    if (open.length === 2 || open.includes(key) || matched.has(key)) return;
    const nextOpen = [...open, key];
    setOpen(nextOpen);
    if (nextOpen.length === 2) {
      const [a,b] = nextOpen;
      const ca = cards.find(c=>c.key===a); const cb = cards.find(c=>c.key===b);
      const nextAttempts = attempts + 1; setAttempts(nextAttempts);
      if (ca && cb && ca.pairId === cb.pairId) {
        const nm = new Set(matched); nm.add(a); nm.add(b); setMatched(nm); setOpen([]);
        if (nm.size === cards.length) {
          const score = 100;
          const xp = pairs.length * 5 + (nextAttempts <= pairs.length * 2 ? 20 : 0);
          const prevXp = prev?.xpEarned ?? 0;
          if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
          saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: 'completed', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        }
      } else {
        setTimeout(() => setOpen([]), 700);
      }
    }
  };

  const reset = () => { setCards(build()); setOpen([]); setMatched(new Set()); setAttempts(0); };
  const done = matched.size === cards.length && cards.length > 0;

  return (
    <section className="my-4 rounded-xl border border-fuchsia-200 dark:border-fuchsia-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Juego de memoria'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      <div className="text-xs text-slate-500 mb-3">Intentos: {attempts} · Parejas: {matched.size/2}/{pairs.length}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        {cards.map(c => {
          const show = open.includes(c.key) || matched.has(c.key);
          const isMatched = matched.has(c.key);
          return (
            <button key={c.key} type="button" onClick={() => flip(c.key)} className={`min-h-[88px] rounded-lg border p-2 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-fuchsia-400 transition-colors ${show ? (isMatched ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/20 dark:border-emerald-700 text-slate-900 dark:text-slate-100' : 'bg-fuchsia-50 border-fuchsia-300 dark:bg-fuchsia-950/20 dark:border-fuchsia-700 text-slate-900 dark:text-slate-100') : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'}`}>
              {show ? c.text : 'DBA'}
            </button>
          );
        })}
      </div>
      {done && <div className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">¡Completado! Intentos: {attempts}. XP: {pairs.length * 5 + (attempts <= pairs.length * 2 ? 20 : 0)}</div>}
      <button type="button" onClick={reset} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm"><RotateCcw className="w-4 h-4" />Reiniciar</button>
    </section>
  );
};
