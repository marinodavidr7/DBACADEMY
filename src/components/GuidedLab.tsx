import React, { useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical } from 'lucide-react';
import type { LessonGuidedLabConfig } from '../data/lessonInteractions';
import { AssignmentSubmitPanel } from './AssignmentSubmitPanel';

interface Props {
  config: LessonGuidedLabConfig;
  storageKey: string;
  courseId?: string;
  lessonId?: string;
  lessonTitle?: string;
}

export const GuidedLab: React.FC<Props> = ({ config, storageKey, courseId, lessonId, lessonTitle }) => {
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`dba_lab_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) setDone(new Set(arr.filter((x) => typeof x === 'string')));
    } catch { /* ignore */ }
  }, [storageKey]);

  const toggle = (id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id); else next.add(id);
    setDone(next);
    try { localStorage.setItem(`dba_lab_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
  };

  const allDone = config.steps.length > 0 && config.steps.every(s => done.has(s.id));
  const submission = config.submission;
  const canShowSubmission = !!(submission?.enabled && courseId && lessonId);

  return (
    <section className="rounded-xl border border-violet-200 dark:border-violet-900/50 bg-white dark:bg-slate-900 p-5 sm:p-6 my-4" aria-label={config.title || 'Laboratorio guiado'}>
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300"><FlaskConical className="w-5 h-5" /></div>
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{config.title || 'Laboratorio guiado'}</h3>
          {config.objective && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{config.objective}</p>}
        </div>
      </div>
      <div className="mt-4 space-y-3">
        {config.steps.map((step, idx) => {
          const checked = done.has(step.id);
          return (
            <label key={step.id} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${checked ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-800' : 'border-slate-200 dark:border-slate-700'}`}>
              <input type="checkbox" checked={checked} onChange={() => toggle(step.id)} className="mt-1 h-4 w-4 accent-violet-600" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Paso {idx + 1}: {step.title}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{step.instruction}</p>
              </div>
              {checked && <CheckCircle2 className="w-4 h-4 text-emerald-600 ml-auto shrink-0 mt-0.5" />}
            </label>
          );
        })}
      </div>
      <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">{done.size}/{config.steps.length} pasos completados {allDone && <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-2">✓ Laboratorio completado</span>}</div>

      {canShowSubmission && submission && (
        <div className="mt-4">
          <AssignmentSubmitPanel
            courseId={courseId}
            lessonId={lessonId}
            lessonTitle={lessonTitle || config.title || 'Laboratorio'}
            config={{
              enabled: true,
              title: submission.title || config.title || 'Entrega del laboratorio',
              instructions: submission.instructions,
              allowedFileTypes: submission.allowedFileTypes || '.doc,.docx,.pdf',
              maxScore: submission.maxScore ?? 100,
            }}
          />
        </div>
      )}
    </section>
  );
};
