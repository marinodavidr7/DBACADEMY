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
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  const toggle = (id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDone(next);
    try {
      localStorage.setItem(`dba_lab_${storageKey}`, JSON.stringify(Array.from(next)));
    } catch {
      /* ignore */
    }
  };

  const doneCount = config.steps.filter((s) => done.has(s.id)).length;
  const allDone = config.steps.length > 0 && doneCount === config.steps.length;
  const pct = config.steps.length > 0 ? Math.round((doneCount / config.steps.length) * 100) : 0;
  const submission = config.submission;
  const canShowSubmission = !!(submission?.enabled && courseId && lessonId);

  return (
    <section
      className="rounded-2xl border border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-br from-white via-white to-violet-50/40 dark:from-[#0D1424] dark:via-[#0D1424] dark:to-violet-950/20 p-5 sm:p-6 my-4 shadow-xs"
      aria-label={config.title || 'Laboratorio guiado'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 shrink-0">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
              Práctica aplicada
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              {config.title || 'Laboratorio guiado'}
            </h3>
            {config.objective && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                {config.objective}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
          {doneCount}/{config.steps.length} pasos
          {allDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
        </span>
      </div>

      <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-4 space-y-2.5">
        {config.steps.map((step, idx) => {
          const checked = done.has(step.id);
          return (
            <label
              key={step.id}
              className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                checked
                  ? 'border-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/25 dark:border-emerald-800/70'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-violet-300 dark:hover:border-violet-700'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(step.id)}
                className="mt-1 h-4 w-4 accent-violet-600 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                      checked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300'
                    }`}
                  >
                    Paso {idx + 1}
                  </span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {step.title}
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {step.instruction}
                </p>
              </div>
              {checked && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              )}
            </label>
          );
        })}
      </div>

      {allDone && (
        <div className="mt-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>¡Todos los pasos del laboratorio están listos! Puedes subir tu entrega abajo.</span>
        </div>
      )}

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
