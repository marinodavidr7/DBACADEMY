import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles } from 'lucide-react';
import type { FlashcardData } from '../types';

interface InteractiveFlashcardProps {
  card: FlashcardData;
  className?: string;
}

export const InteractiveFlashcard: React.FC<InteractiveFlashcardProps> = ({ card, className = '' }) => {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className={`perspective-[1200px] ${className}`}>
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        className="group w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-2xl"
        aria-pressed={flipped}
        aria-label={flipped ? 'Ver anverso de la tarjeta' : 'Ver reverso de la tarjeta'}
      >
        <div
          className="relative min-h-[220px] w-full transition-transform duration-500 [transform-style:preserve-3d]"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {/* Front */}
          <div className="absolute inset-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm [backface-visibility:hidden] flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                <Sparkles className="w-3.5 h-3.5" /> Concepto
              </span>
              {card.category && (
                <span className="text-[11px] px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {card.category}
                </span>
              )}
            </div>
            <div className="flex-1 flex items-center justify-center text-center">
              <p className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {card.front}
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-4">Clic para ver la definición</p>
          </div>

          {/* Back */}
          <div
            className="absolute inset-0 rounded-2xl border border-sky-200 dark:border-sky-800 bg-gradient-to-br from-sky-50 to-white dark:from-sky-950/30 dark:to-slate-900 p-6 shadow-sm [backface-visibility:hidden] flex flex-col"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Definición
              </span>
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="flex-1 flex items-center justify-center text-center">
              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {card.back}
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-4">Clic para volver al concepto</p>
          </div>
        </div>
      </button>
    </div>
  );
};

interface FlashcardDeckProps {
  cards: FlashcardData[];
  title?: string;
  className?: string;
}

export const FlashcardDeck: React.FC<FlashcardDeckProps> = ({ cards, title = 'Tarjetas de repaso', className = '' }) => {
  const [index, setIndex] = useState(0);
  const [key, setKey] = useState(0);

  if (!cards.length) return null;
  const safeIndex = Math.min(index, cards.length - 1);
  const card = cards[safeIndex];

  const go = (delta: number) => {
    setIndex((i) => {
      const next = i + delta;
      if (next < 0) return cards.length - 1;
      if (next >= cards.length) return 0;
      return next;
    });
    setKey((k) => k + 1);
  };

  return (
    <section className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 p-4 sm:p-5 ${className}`} aria-label={title}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Retención</p>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {safeIndex + 1} / {cards.length}
        </div>
      </div>

      <InteractiveFlashcard key={`${card.id}-${key}`} card={card} />

      <div className="flex items-center justify-between mt-4 gap-3">
        <button
          type="button"
          onClick={() => go(-1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="w-4 h-4" /> Anterior
        </button>
        <div className="flex gap-1.5" aria-hidden="true">
          {cards.map((_, i) => (
            <span
              key={i}
              className={`w-2 h-2 rounded-full ${i === safeIndex ? 'bg-sky-600 dark:bg-sky-400' : 'bg-slate-300 dark:bg-slate-700'}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Siguiente <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};

export default InteractiveFlashcard;
