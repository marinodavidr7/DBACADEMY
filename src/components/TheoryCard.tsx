import React from 'react';
import { BookOpen, Lightbulb, ListChecks } from 'lucide-react';
import type { TheoryCardData } from '../types';

interface TheoryCardProps {
  card: TheoryCardData;
  index?: number;
  className?: string;
}

export const TheoryCard: React.FC<TheoryCardProps> = ({ card, index, className = '' }) => {
  return (
    <article
      className={`rounded-2xl border border-sky-200/80 dark:border-sky-800/60 bg-gradient-to-br from-white via-sky-50/40 to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 shadow-sm overflow-hidden ${className}`}
    >
      <header className="px-5 py-4 border-b border-sky-100 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/20 flex items-start gap-3">
        <div className="mt-0.5 w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
          <BookOpen className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Teoría {typeof index === 'number' ? `· ${index + 1}` : ''}
          </p>
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {card.title}
          </h3>
        </div>
      </header>

      <div className="p-5 space-y-5">
        <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {card.content}
        </div>

        {card.keyDefinitions && card.keyDefinitions.length > 0 && (
          <section aria-label="Definiciones clave">
            <div className="flex items-center gap-2 mb-3">
              <ListChecks className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Definiciones clave</h4>
            </div>
            <dl className="grid gap-2">
              {card.keyDefinitions.map((def, i) => (
                <div
                  key={`${card.id}-def-${i}`}
                  className="rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/50 dark:bg-indigo-950/20 px-4 py-3"
                >
                  <dt className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">{def.term}</dt>
                  <dd className="text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">{def.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {card.examples && card.examples.length > 0 && (
          <section aria-label="Ejemplos">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Ejemplos</h4>
            </div>
            <div className="grid gap-2">
              {card.examples.map((ex, i) => (
                <div
                  key={`${card.id}-ex-${i}`}
                  className="rounded-xl border border-amber-100 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-3"
                >
                  {ex.title && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400 mb-1">
                      {ex.title}
                    </p>
                  )}
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{ex.content}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
};

export default TheoryCard;
