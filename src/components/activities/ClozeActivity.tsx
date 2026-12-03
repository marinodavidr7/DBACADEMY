import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Lightbulb } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'cloze' }>; userId: string; courseId: string; lessonId: string; }

function normalize(s: string) { return s.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''); }

export const ClozeActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const blanks = cfg.blanks || [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [hintsUsed, setHintsUsed] = useState<Set<string>>(new Set());
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  const parts = useMemo(() => {
    const text = cfg.text || '';
    const re = /\{\{([a-zA-Z0-9_-]+)\}\}|_{3,}/g;
    const out: Array<{ type: 'text'; value: string } | { type: 'blank'; id: string }> = [];
    let last = 0; let m: RegExpExecArray | null; let blankIdx = 0;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out.push({ type: 'text', value: text.slice(last, m.index) });
      const id = m[1] || blanks[blankIdx]?.id || `b${blankIdx}`;
      out.push({ type: 'blank', id });
      blankIdx++; last = re.lastIndex;
    }
    if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
    return out;
  }, [cfg.text, blanks]);

  const bank = useMemo(() => {
    if (cfg.mode !== 'bank') return [];
    const vals = blanks.flatMap(b => [b.answer, ...(b.alternatives || [])]);
    return Array.from(new Set(vals)).sort(() => Math.random() - 0.5);
  }, [blanks, cfg.mode]);

  const resultFor = (id: string) => {
    const b = blanks.find(x => x.id === id);
    if (!b) return false;
    const v = normalize(values[id] || '');
    const accepted = [b.answer, ...(b.alternatives || [])].map(normalize);
    return accepted.includes(v);
  };

  const score = blanks.length ? Math.round((blanks.filter(b => resultFor(b.id)).length / blanks.length) * 100) : 0;
  const xp = blanks.reduce((acc, b) => acc + (resultFor(b.id) ? (hintsUsed.has(b.id) ? Math.max(1, (cfg.pointsPerBlank ?? 5) - (cfg.hintPenalty ?? 2)) : (cfg.pointsPerBlank ?? 5)) : 0), 0);

  const check = () => {
    setChecked(true);
    const prevXp = prev?.xpEarned ?? 0;
    if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
    saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: score >= (activity.passingScore ?? 70) ? 'completed' : 'failed', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), completedAt: score >= (activity.passingScore ?? 70) ? new Date().toISOString() : prev?.completedAt, updatedAt: new Date().toISOString() });
  };

  return (
    <section className="my-4 rounded-xl border border-teal-200 dark:border-teal-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Completar la palabra'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      <div className="text-sm leading-7 text-slate-800 dark:text-slate-200">
        {parts.map((p, i) => p.type === 'text' ? <span key={i}>{p.value}</span> : (
          <span key={i} className="inline-flex items-center mx-1 align-baseline">
            {cfg.mode === 'bank' ? (
              <select value={values[p.id] || ''} onChange={e => { setValues(v => ({ ...v, [p.id]: e.target.value })); setChecked(false); }} className="border rounded px-2 py-1 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600">
                <option value="">—</option>
                {bank.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            ) : (
              <input value={values[p.id] || ''} onChange={e => { setValues(v => ({ ...v, [p.id]: e.target.value })); setChecked(false); }} className="border-b-2 border-teal-400 bg-transparent px-1 py-0.5 w-32 sm:w-40 focus:outline-none focus:border-teal-600" aria-label={`Hueco ${p.id}`} />
            )}
            {checked && (resultFor(p.id) ? <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-1" /> : <XCircle className="w-4 h-4 text-red-600 ml-1" />)}
          </span>
        ))}
      </div>
      {!checked && blanks.some(b => b.hint) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {blanks.filter(b => b.hint && !hintsUsed.has(b.id)).map(b => (
            <button key={b.id} type="button" onClick={() => setHintsUsed(s => new Set(s).add(b.id))} className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"><Lightbulb className="w-3.5 h-3.5" />Pista: {b.id}</button>
          ))}
        </div>
      )}
      {hintsUsed.size > 0 && <div className="mt-2 text-xs text-amber-700 dark:text-amber-300">{blanks.filter(b => hintsUsed.has(b.id)).map(b => <div key={b.id}><strong>{b.id}:</strong> {b.hint}</div>)}</div>}
      {checked && (
        <div className="mt-3 space-y-2">
          <div className={`text-sm font-medium ${score >= (activity.passingScore ?? 70) ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>Puntaje: {score}% · XP: {xp}</div>
          {blanks.filter(b => !resultFor(b.id)).map(b => (
            <div key={b.id} className="text-xs rounded bg-red-50 dark:bg-red-950/20 p-2 text-red-800 dark:text-red-200"><strong>{b.id}:</strong> respuesta correcta: <em>{b.answer}</em>{b.explanation ? ` — ${b.explanation}` : ''}</div>
          ))}
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={check} className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold">Comprobar</button>
        {checked && <button type="button" onClick={() => setChecked(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm">Editar respuestas</button>}
      </div>
    </section>
  );
};
