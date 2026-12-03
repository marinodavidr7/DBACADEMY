import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Play } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'code-fill' }>; userId: string; courseId: string; lessonId: string; }

function normalize(s: string) { return s.trim().toLowerCase().replace(/\s+/g, ' '); }

export const CodeFillActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const blanks = cfg.blanks || [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  const parts = useMemo(() => {
    const code = cfg.code || '';
    const re = /\{\{([a-zA-Z0-9_-]+)\}\}|_{3,}/g;
    const out: Array<{ type: 'text'; value: string } | { type: 'blank'; id: string }> = [];
    let last = 0; let m: RegExpExecArray | null; let bi = 0;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out.push({ type: 'text', value: code.slice(last, m.index) });
      out.push({ type: 'blank', id: m[1] || blanks[bi]?.id || `b${bi}` });
      bi++; last = re.lastIndex;
    }
    if (last < code.length) out.push({ type: 'text', value: code.slice(last) });
    return out;
  }, [cfg.code, blanks]);

  const okFor = (id: string) => {
    const b = blanks.find(x => x.id === id);
    if (!b) return false;
    const v = normalize(values[id] || '');
    return [b.answer, ...(b.alternatives || [])].map(normalize).includes(v);
  };

  const buildFilled = () => {
    let s = cfg.code || '';
    for (const b of blanks) s = s.replace(`{{${b.id}}}`, values[b.id] || '').replace('___', values[b.id] || '');
    // also replace remaining ___ by order
    let i = 0;
    s = (cfg.code || '').replace(/\{\{([a-zA-Z0-9_-]+)\}\}|_{3,}/g, (_, id) => {
      const bid = id || blanks[i]?.id;
      i++;
      return values[bid] || '';
    });
    return s;
  };

  const check = () => {
    setChecked(true);
    const filled = buildFilled();
    if (cfg.language === 'sql') {
      setOutput('Verificación SQL: compara tu consulta con la respuesta esperada del ejercicio. ' + (blanks.every(b => okFor(b.id)) ? 'Huecos correctos.' : 'Revisa los huecos marcados.'));
    } else if (cfg.expectedOutput) {
      setOutput(normalize(filled).includes(normalize(cfg.expectedOutput)) || blanks.every(b => okFor(b.id)) ? 'Salida esperada alcanzada.' : `Salida esperada: ${cfg.expectedOutput}`);
    } else {
      setOutput(blanks.every(b => okFor(b.id)) ? 'Código correcto.' : 'Hay huecos incorrectos. Revisa los marcados en rojo.');
    }
    const score = blanks.length ? Math.round((blanks.filter(b => okFor(b.id)).length / blanks.length) * 100) : 0;
    const xp = blanks.filter(b => okFor(b.id)).length * (score === 100 ? 15 : 10);
    const prevXp = prev?.xpEarned ?? 0;
    if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
    saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: score >= (activity.passingScore ?? 70) ? 'completed' : 'failed', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), completedAt: score >= 70 ? new Date().toISOString() : prev?.completedAt, updatedAt: new Date().toISOString() });
  };

  const score = blanks.length ? Math.round((blanks.filter(b => okFor(b.id)).length / blanks.length) * 100) : 0;

  return (
    <section className="my-4 rounded-xl border border-cyan-200 dark:border-cyan-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Completar código'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      <div className="rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-sm overflow-x-auto">
        <div className="text-xs text-slate-400 mb-2 uppercase">{cfg.language}</div>
        <pre className="whitespace-pre-wrap break-words">
          {parts.map((p, i) => p.type === 'text' ? <span key={i}>{p.value}</span> : (
            <span key={i} className="inline-flex items-center gap-1 align-baseline">
              <input value={values[p.id] || ''} onChange={e => { setValues(v => ({ ...v, [p.id]: e.target.value })); setChecked(false); }} className="bg-slate-800 border border-cyan-500/60 rounded px-2 py-0.5 text-cyan-200 w-28 sm:w-36 focus:outline-none focus:ring-2 focus:ring-cyan-400" aria-label={`Hueco ${p.id}`} />
              {checked && (okFor(p.id) ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-red-400" />)}
            </span>
          ))}
        </pre>
      </div>
      {checked && output && <div className={`mt-3 text-sm rounded-lg p-3 ${score >= 70 ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200'}`}>{output}</div>}
      {checked && blanks.some(b => !okFor(b.id) && b.hint) && <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">{blanks.filter(b => !okFor(b.id) && b.hint).map(b => <div key={b.id}><strong>{b.id}:</strong> {b.hint}</div>)}</div>}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={check} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold"><Play className="w-4 h-4" />Ejecutar y comprobar</button>
      </div>
    </section>
  );
};
