import React, { useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';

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

function getLabelStyles(label?: string, side: 'front' | 'back' = 'front'): {
  badge: string;
  border: string;
  bg: string;
} {
  const norm = (label || '').trim().toLowerCase();
  if (/^(mal|mito|amenaza|riesgo|incorrecto)$/.test(norm)) {
    return {
      badge: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800',
      border: 'border-rose-200 dark:border-rose-900 hover:border-rose-300 dark:hover:border-rose-700',
      bg: 'bg-[#FFF9FA] dark:bg-[#190F14]',
    };
  }
  if (/^(bien|realidad|defensa|soluci[oó]n|correcto)$/.test(norm)) {
    return {
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
      border: 'border-emerald-300 dark:border-emerald-800',
      bg: 'bg-[#F2FBF7] dark:bg-[#0B1D17]',
    };
  }
  if (side === 'back') {
    return {
      badge: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-800',
      border: 'border-cyan-300 dark:border-cyan-800',
      bg: 'bg-[#F2FAFC] dark:bg-[#0B1726]',
    };
  }
  return {
    badge: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    border: 'border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-700',
    bg: 'bg-white dark:bg-[#0D1424]',
  };
}

export const FlipCardGroup: React.FC<Props> = ({ items, storageKey, title }) => {
  const [flipped, setFlipped] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_flip_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });

  const [seen, setSeen] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_flip_seen_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });

  const toggle = (id: string) => {
    const next = new Set(flipped);
    const nextSeen = new Set(seen);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
      nextSeen.add(id);
    }
    setFlipped(next);
    setSeen(nextSeen);
    try {
      localStorage.setItem(`dba_flip_${storageKey}`, JSON.stringify(Array.from(next)));
      localStorage.setItem(`dba_flip_seen_${storageKey}`, JSON.stringify(Array.from(nextSeen)));
    } catch {
      /* ignore */
    }
  };

  const resetAll = () => {
    setFlipped(new Set());
    try {
      localStorage.setItem(`dba_flip_${storageKey}`, JSON.stringify([]));
    } catch {
      /* ignore */
    }
  };

  const seenCount = items.filter((it) => seen.has(it.id) || flipped.has(it.id)).length;

  return (
    <section
      className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1120] p-4 sm:p-5"
      aria-label={title || 'Tarjetas invertidas'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-block w-1.5 h-5 rounded-full bg-cyan-600 dark:bg-cyan-400 shrink-0" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
            {title || 'Tarjetas de repaso'}
          </h3>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {seenCount}/{items.length} volteadas
          </span>
          {flipped.size > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const isFlipped = flipped.has(item.id);
          const frontStyle = getLabelStyles(item.frontLabel, 'front');
          const backStyle = getLabelStyles(item.backLabel, 'back');

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isFlipped}
              aria-label={`${item.frontLabel || 'Tarjeta'}${isFlipped ? ', mostrando reverso' : ', mostrando frente'}. Presiona Enter o Espacio para voltear.`}
              onClick={() => toggle(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(item.id);
                }
              }}
              className="group [perspective:1000px] min-h-[212px] text-left focus:outline-none focus:ring-4 focus:ring-cyan-200 dark:focus:ring-cyan-800 rounded-xl"
            >
              <div
                className="relative w-full h-full min-h-[212px] transition-transform duration-500"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Front Face */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg)',
                  }}
                  className={`absolute inset-0 rounded-xl border ${frontStyle.border} ${frontStyle.bg} p-4 flex flex-col justify-between shadow-xs transition-opacity duration-200 ${
                    isFlipped ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {item.frontLabel ? (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${frontStyle.badge}`}
                      >
                        {item.frontLabel}
                      </span>
                    ) : (
                      <span />
                    )}
                    <RotateCw className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors" aria-hidden="true" />
                  </div>

                  <div className="my-auto py-2 text-center overflow-y-auto max-h-[124px]">
                    {item.frontImage && (
                      <img src={item.frontImage} alt="" className="max-h-20 mx-auto mb-2 object-contain" loading="lazy" decoding="async" />
                    )}
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {item.front}
                    </div>
                  </div>

                  <div className="text-[11px] font-medium text-cyan-700 dark:text-cyan-400 text-center">
                    Toca o presiona Enter para voltear
                  </div>
                </div>

                {/* Back Face */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                  className={`absolute inset-0 rounded-xl border ${backStyle.border} ${backStyle.bg} p-4 flex flex-col justify-between shadow-xs transition-opacity duration-200 ${
                    isFlipped ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {item.backLabel ? (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${backStyle.badge}`}
                      >
                        {item.backLabel}
                      </span>
                    ) : (
                      <span />
                    )}
                    <RotateCw className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </div>

                  <div className="my-auto py-2 overflow-y-auto max-h-[124px]">
                    {item.backImage && (
                      <img src={item.backImage} alt="" className="max-h-20 mb-2 object-contain mx-auto" loading="lazy" decoding="async" />
                    )}
                    <div className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                      {item.back}
                    </div>
                  </div>

                  <div className="text-[11px] font-medium text-cyan-700 dark:text-cyan-400 text-center">
                    Toca para volver al frente
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
