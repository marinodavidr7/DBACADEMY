import React, { useState } from 'react';

export interface FlipCardItem {
  id: string;
  front: React.ReactNode;
  back: React.ReactNode;
  frontLabel?: string;
  backLabel?: string;
  frontImage?: string;
  backImage?: string;
}

interface Props {
  items: FlipCardItem[];
  storageKey: string;
  title?: string;
}

export const FlipCardGroup: React.FC<Props> = ({ items, storageKey, title }) => {
  const [flipped, setFlipped] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_flip_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch { return new Set(); }
  });

  const toggle = (id: string) => {
    const next = new Set(flipped);
    if (next.has(id)) next.delete(id); else next.add(id);
    setFlipped(next);
    try { localStorage.setItem(`dba_flip_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
  };

  return (
    <section className="my-4" aria-label={title || 'Tarjetas invertidas'}>
      {title && <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">{title}</h3>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const isFlipped = flipped.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isFlipped}
              aria-label={`${item.frontLabel || 'Tarjeta'}${isFlipped ? ', mostrando reverso' : ', mostrando frente'}. Presiona Enter o Espacio para voltear.`}
              onClick={() => toggle(item.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(item.id); } }}
              className="group [perspective:1000px] min-h-[180px] focus:outline-none focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 rounded-xl"
            >
              <div className={`relative w-full h-full min-h-[180px] transition-transform duration-500 [transform-style:preserve-3d] ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}>
                <div className="absolute inset-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 [backface-visibility:hidden] flex flex-col items-center justify-center text-center shadow-sm">
                  {item.frontImage && <img src={item.frontImage} alt="" className="max-h-24 mb-2 object-contain" loading="lazy" />}
                  <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{item.front}</div>
                  <div className="mt-2 text-xs text-blue-600 dark:text-blue-400">Clic / Enter para voltear</div>
                </div>
                <div className="absolute inset-0 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-slate-800 p-4 [transform:rotateY(180deg)] [backface-visibility:hidden] overflow-auto text-left shadow-sm">
                  {item.backImage && <img src={item.backImage} alt="" className="max-h-24 mb-2 object-contain mx-auto" loading="lazy" />}
                  <div className="text-sm text-slate-700 dark:text-slate-200">{item.back}</div>
                  <div className="mt-2 text-xs text-blue-600 dark:text-blue-400 text-center">Clic / Enter para volver</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
