import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, CheckCircle2 } from 'lucide-react';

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

export const HotspotImage: React.FC<Props> = ({ image, imageAlt, hotspots, storageKey, title, instruction }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [visited, setVisited] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_hotspot_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch { return new Set(); }
  });
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const lastPinRef = useRef<HTMLButtonElement | null>(null);

  const open = (idx: number, btn?: HTMLButtonElement) => {
    setActiveIdx(idx);
    if (btn) lastPinRef.current = btn;
    const id = hotspots[idx]?.id;
    if (id && !visited.has(id)) {
      const next = new Set(visited); next.add(id); setVisited(next);
      try { localStorage.setItem(`dba_hotspot_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
    }
  };
  const close = () => { setActiveIdx(null); lastPinRef.current?.focus(); };
  const prev = () => setActiveIdx((i) => (i === null ? 0 : (i - 1 + hotspots.length) % hotspots.length));
  const next = () => setActiveIdx((i) => (i === null ? 0 : (i + 1) % hotspots.length));

  useEffect(() => {
    if (activeIdx !== null) closeRef.current?.focus();
  }, [activeIdx]);

  useEffect(() => {
    if (activeIdx === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIdx]); // eslint-disable-line

  const active = activeIdx !== null ? hotspots[activeIdx] : null;

  return (
    <section className="my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5" aria-label={title || 'Gráfico caliente'}>
      {title && <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>}
      {instruction && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{instruction}</p>}
      <div className="relative inline-block w-full max-w-full">
        <img src={image} alt={imageAlt || title || 'Imagen interactiva'} className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700" loading="lazy" />
        {hotspots.map((h, idx) => {
          const isVisited = visited.has(h.id);
          return (
            <button
              key={h.id}
              type="button"
              aria-label={`Pin ${idx + 1}: ${h.title}${isVisited ? ', visitado' : ''}`}
              aria-haspopup="dialog"
              onClick={(e) => open(idx, e.currentTarget)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(idx, e.currentTarget); } }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-600 text-white text-xs font-bold shadow-lg border-2 border-white dark:border-slate-900 flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-blue-300 dark:focus:ring-blue-700 hover:scale-110 transition-transform"
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
            >
              {isVisited ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
            </button>
          );
        })}
      </div>

      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">{visited.size}/{hotspots.length} pines visitados</div>

      {active && activeIdx !== null && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label={active.title} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">{active.title}</h4>
              <button ref={closeRef} type="button" onClick={close} aria-label="Cerrar (Esc)" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3 max-h-[70vh] overflow-auto">
              {active.image && <img src={active.image} alt={active.imageAlt || active.title} className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700" loading="lazy" />}
              <p className="text-sm text-slate-700 dark:text-slate-200">{active.text}</p>
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onClick={prev} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"><ChevronLeft className="w-4 h-4" />Anterior</button>
              <span className="text-xs text-slate-500 dark:text-slate-400">{activeIdx + 1} / {hotspots.length}</span>
              <button type="button" onClick={next} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">Siguiente<ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
