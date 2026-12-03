import React, { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { normalizarUrlImagen } from '../utils/imageUtils';

export interface HotspotItem {
  id: string;
  title: string;
  text: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  image?: string;
  imageAlt?: string;
}

interface Props {
  image: string;
  imageAlt?: string;
  hotspots: HotspotItem[];
  storageKey: string;
  title?: string;
  instruction?: string;
}

export const HotspotImage: React.FC<Props> = ({
  image,
  imageAlt,
  hotspots,
  storageKey,
  title,
  instruction,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [visited, setVisited] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_hotspot_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });

  const normalizedImage = normalizarUrlImagen(image) || image;

  const markVisited = (idx: number) => {
    const id = hotspots[idx]?.id;
    if (id && !visited.has(id)) {
      const next = new Set(visited);
      next.add(id);
      setVisited(next);
      try {
        localStorage.setItem(`dba_hotspot_${storageKey}`, JSON.stringify(Array.from(next)));
      } catch {
        /* ignore */
      }
    }
  };

  const open = (idx: number) => {
    setActiveIdx(idx);
    markVisited(idx);
  };

  const prev = () => {
    if (hotspots.length === 0) return;
    setActiveIdx((i) => {
      const nextIdx = i === null ? 0 : (i - 1 + hotspots.length) % hotspots.length;
      markVisited(nextIdx);
      return nextIdx;
    });
  };

  const next = () => {
    if (hotspots.length === 0) return;
    setActiveIdx((i) => {
      const nextIdx = i === null ? 0 : (i + 1) % hotspots.length;
      markVisited(nextIdx);
      return nextIdx;
    });
  };

  const active = activeIdx !== null ? hotspots[activeIdx] : null;
  const visitedCount = hotspots.filter((h) => visited.has(h.id)).length;
  const pct = hotspots.length > 0 ? Math.round((visitedCount / hotspots.length) * 100) : 0;

  return (
    <section
      className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-5 shadow-xs"
      aria-label={title || 'Gráfico caliente'}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            Mapa Interactivo
          </span>
          {title && (
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">{title}</h3>
          )}
          {instruction && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">{instruction}</p>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
          {visitedCount}/{hotspots.length} puntos
          {visitedCount === hotspots.length && hotspots.length > 0 && (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          )}
        </span>
      </div>

      <div className="mb-3 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="relative inline-block w-full max-w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950/5 dark:bg-slate-950">
        <img
          src={normalizedImage}
          alt={imageAlt || title || 'Imagen interactiva'}
          referrerPolicy="no-referrer"
          className="w-full h-auto block"
          loading="lazy" decoding="async"
        />
        {hotspots.map((h, idx) => {
          const isVisited = visited.has(h.id);
          const isCurrent = activeIdx === idx;
          return (
            <button
              key={h.id}
              type="button"
              aria-label={`Pin ${idx + 1}: ${h.title}${isVisited ? ', visitado' : ''}`}
              aria-pressed={isCurrent}
              onClick={() => open(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  open(idx);
                }
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full text-white text-xs font-bold shadow-lg border-2 border-white dark:border-slate-900 flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-cyan-300 dark:focus:ring-cyan-700 transition-transform ${
                isCurrent
                  ? 'bg-amber-500 scale-125 ring-4 ring-amber-400/40 z-20'
                  : isVisited
                  ? 'bg-emerald-600 hover:scale-110 z-10'
                  : 'bg-cyan-600 hover:scale-110 z-10'
              }`}
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
              title={h.title}
            >
              {!isVisited && !isCurrent && (
                <span
                  className="absolute inset-0 rounded-full bg-cyan-400/60 motion-safe:animate-ping pointer-events-none"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 font-mono">
                {idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick-select legend pills */}
      <div className="mt-3 flex flex-wrap gap-2">
        {hotspots.map((h, idx) => {
          const isVisited = visited.has(h.id);
          const isCurrent = activeIdx === idx;
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => open(idx)}
              aria-pressed={isCurrent}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-600'
                  : isVisited
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300 hover:bg-emerald-100/70'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 hover:border-cyan-400'
              }`}
            >
              <span className="font-mono text-[11px] opacity-80">{idx + 1}.</span>
              <span>{h.title}</span>
              {isVisited && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Inline inspection card (non-blocking, preserves diagram visibility) */}
      <div className="mt-3" aria-live="polite">
        {active && activeIdx !== null ? (
          <div className="rounded-xl border border-cyan-200 dark:border-cyan-800/70 border-l-4 border-l-cyan-600 dark:border-l-cyan-400 bg-slate-50/80 dark:bg-slate-900/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-cyan-600 text-white text-xs font-mono font-bold shrink-0">
                  {activeIdx + 1}
                </span>
                <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                  {active.title}
                </h4>
              </div>
              {hotspots.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={prev}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Anterior
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1">
                    {activeIdx + 1}/{hotspots.length}
                  </span>
                  <button
                    type="button"
                    onClick={next}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Siguiente
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {active.image && (
              <img
                src={normalizarUrlImagen(active.image) || active.image}
                alt={active.imageAlt || active.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-60 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                loading="lazy" decoding="async"
              />
            )}
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {active.text}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 text-center">
            Selecciona un pin en el gráfico o en las etiquetas para ver su explicación sin salir del diagrama.
          </div>
        )}
      </div>
    </section>
  );
};
