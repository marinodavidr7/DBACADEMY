import React, { useMemo, useState } from 'react';
import { RotateCcw, Check, X } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'flashcards' }>; userId: string; courseId: string; lessonId: string; }

export const FlashcardsActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const cards = useMemo(() => { const a=[...(cfg.cards||[])]; if(cfg.shuffle!==false){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}} return a.slice(0, cfg.sessionSize || a.length); }, [cfg.cards, cfg.shuffle, cfg.sessionSize]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [again, setAgain] = useState<Set<string>>(new Set());
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);
  const cur = cards[idx];
  const done = idx >= cards.length;

  const mark = (k: boolean) => {
    if (!cur) return;
    const nk = new Set(known); const na = new Set(again);
    if (k) { nk.add(cur.id); na.delete(cur.id); } else { na.add(cur.id); nk.delete(cur.id); }
    setKnown(nk); setAgain(na); setFlipped(false); setIdx(i => i + 1);
    if (idx + 1 >= cards.length) {
      const mastered = nk.size;
      const score = cards.length ? Math.round((mastered / cards.length) * 100) : 0;
      const xp = mastered * 2 + (score === 100 ? 5 : 0);
      const prevXp = prev?.xpEarned ?? 0;
      if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
      saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: score >= 70 ? 'completed' : 'in-progress', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), updatedAt: new Date().toISOString() });
    }
  };

  const restart = () => { setIdx(0); setFlipped(false); setKnown(new Set()); setAgain(new Set()); };

  return (
    <section className="my-4 rounded-xl border border-pink-200 dark:border-pink-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Tarjetas de memoria'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      {!done && cur ? (
        <>
          <p className="text-xs text-slate-500 mb-2">Tarjeta {idx + 1} de {cards.length} · Dominadas: {known.size}</p>
          <button type="button" onClick={() => setFlipped(f => !f)} className="w-full min-h-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-6 text-center focus:outline-none focus:ring-4 focus:ring-pink-200 dark:focus:ring-pink-900">
            <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">{flipped ? 'Respuesta' : 'Pregunta / Concepto'}</div>
            <div className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100">{flipped ? cur.back : cur.front}</div>
            <div className="text-xs text-pink-600 dark:text-pink-400 mt-3">Toca para {flipped ? 'ver frente' : 'voltear'}</div>
          </button>
          {flipped && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => mark(false)} className="py-3 rounded-lg bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-300 font-semibold inline-flex items-center justify-center gap-2"><X className="w-4 h-4" />Aún no</button>
              <button type="button" onClick={() => mark(true)} className="py-3 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 font-semibold inline-flex items-center justify-center gap-2"><Check className="w-4 h-4" />Lo sé</button>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-6">
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100">Mazo completado</p>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">Dominadas: {known.size}/{cards.length} · XP: {known.size * 2 + (known.size===cards.length?5:0)}</p>
          <button type="button" onClick={restart} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-pink-600 hover:bg-pink-700 text-white font-semibold"><RotateCcw className="w-4 h-4" />Repetir mazo</button>
        </div>
      )}
    </section>
  );
};
