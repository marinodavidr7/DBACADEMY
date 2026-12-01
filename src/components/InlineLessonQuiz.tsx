import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { LessonInlineQuizConfig } from '../data/lessonInteractions';

interface Props {
  config: LessonInlineQuizConfig;
  storageKey: string;
  onAllCorrect?: () => void;
}

export const InlineLessonQuiz: React.FC<Props> = ({ config, storageKey, onAllCorrect }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`dba_inline_quiz_${storageKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setAnswers(parsed.answers || {});
          setSubmitted(parsed.submitted || {});
        }
      }
    } catch { /* ignore */ }
  }, [storageKey]);

  const persist = (nextAnswers: Record<string, string>, nextSubmitted: Record<string, boolean>) => {
    setAnswers(nextAnswers);
    setSubmitted(nextSubmitted);
    try { localStorage.setItem(`dba_inline_quiz_${storageKey}`, JSON.stringify({ answers: nextAnswers, submitted: nextSubmitted })); } catch { /* ignore */ }
  };

  const select = (qId: string, optId: string) => {
    if (submitted[qId]) return;
    const nextAnswers = { ...answers, [qId]: optId };
    const nextSubmitted = { ...submitted, [qId]: true };
    persist(nextAnswers, nextSubmitted);
  };

  const retry = (qId: string) => {
    const nextAnswers = { ...answers }; delete nextAnswers[qId];
    const nextSubmitted = { ...submitted }; delete nextSubmitted[qId];
    persist(nextAnswers, nextSubmitted);
  };

  const correctCount = useMemo(() => config.questions.filter(q => submitted[q.id] && answers[q.id] === q.correctOptionId).length, [answers, config.questions, submitted]);
  const allAnswered = config.questions.every(q => submitted[q.id]);
  const allCorrect = config.questions.length > 0 && correctCount === config.questions.length;

  useEffect(() => { if (allCorrect) onAllCorrect?.(); }, [allCorrect, onAllCorrect]);

  return (
    <section className="rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-white dark:bg-slate-900 p-5 sm:p-6 my-4" aria-label={config.title || 'Mini-evaluación'}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{config.title || 'Mini-evaluación'}</h3>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{correctCount}/{config.questions.length} correctas</span>
      </div>

      <div className="space-y-5">
        {config.questions.map((q, idx) => {
          const selected = answers[q.id];
          const isSubmitted = !!submitted[q.id];
          const isCorrect = isSubmitted && selected === q.correctOptionId;
          return (
            <div key={q.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-3">
                <span className="text-slate-500 mr-1">{idx + 1}.</span>{q.prompt}
              </p>
              <div className="space-y-2" role="radiogroup" aria-label={q.prompt}>
                {q.options.map((opt) => {
                  const isSelected = selected === opt.id;
                  const isRight = opt.id === q.correctOptionId;
                  let cls = 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50';
                  if (isSubmitted && isRight) cls = 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-700';
                  else if (isSubmitted && isSelected && !isRight) cls = 'border-red-400 bg-red-50 dark:bg-red-950/30 dark:border-red-700';
                  else if (isSelected) cls = 'border-blue-400 bg-blue-50 dark:bg-blue-950/30';
                  return (
                    <label key={opt.id} className={`flex items-start gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors ${cls} ${isSubmitted ? 'cursor-default' : ''}`}>
                      <input
                        type="radio"
                        name={`inline-q-${storageKey}-${q.id}`}
                        checked={isSelected}
                        onChange={() => select(q.id, opt.id)}
                        disabled={isSubmitted}
                        className="mt-0.5 h-4 w-4 accent-blue-600 shrink-0"
                      />
                      <span className="text-slate-800 dark:text-slate-200 flex-1">{opt.text}</span>
                      {isSubmitted && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />}
                      {isSubmitted && isSelected && !isRight && <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />}
                    </label>
                  );
                })}
              </div>

              {isSubmitted && (
                <div className={`mt-3 rounded-lg p-3 text-sm ${isCorrect ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-200'}`}>
                  <p className="font-semibold">{isCorrect ? 'Correcto.' : 'Incorrecto.'}</p>
                  <p className="mt-1">{q.explanation}</p>
                  {!isCorrect && (
                    <button type="button" onClick={() => retry(q.id)} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold underline">
                      <RotateCcw className="w-3.5 h-3.5" /> Intentar de nuevo
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {allAnswered && (
        <div className={`mt-4 rounded-lg p-3 text-sm font-medium ${allCorrect ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200'}`}>
          {allCorrect ? '¡Excelente! Respondiste todas correctamente.' : `Has respondido todas. Correctas: ${correctCount}/${config.questions.length}. Puedes reintentar las incorrectas.`}
        </div>
      )}
    </section>
  );
};
