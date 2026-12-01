import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { LessonPin, LessonPinsConfig } from '../data/lessonInteractions';

function PinIcon({ icon }: { icon: LessonPin['icon'] }) {
  const common = 'w-8 h-8';
  if (icon === 'personal') {
    return (
      <svg className={common} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="18" r="8" fill="#22c55e" />
        <path d="M16 52c0-8.837 7.163-16 16-16s16 7.163 16 16" fill="#22c55e" />
      </svg>
    );
  }
  if (icon === 'organizational') {
    return (
      <svg className={common} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="12" r="5" fill="#f97316" />
        <circle cx="14" cy="36" r="5" fill="#ef4444" />
        <circle cx="50" cy="36" r="5" fill="#3b82f6" />
        <path d="M32 17v10M32 27l-14 6M32 27l14 6" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
        <path d="M9 50c0-5 2.5-9 5-9s5 4 5 9M27 50c0-5 2.5-9 5-9s5 4 5 9M45 50c0-5 2.5-9 5-9s5 4 5 9" fill="#f97316" opacity=".9" />
      </svg>
    );
  }
  if (icon === 'government') {
    return (
      <svg className={common} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 8L8 24h48L32 8z" fill="#7dd3fc" />
        <rect x="12" y="26" width="6" height="22" fill="#38bdf8" />
        <rect x="29" y="26" width="6" height="22" fill="#38bdf8" />
        <rect x="46" y="26" width="6" height="22" fill="#38bdf8" />
        <rect x="8" y="48" width="48" height="6" fill="#0ea5e9" />
      </svg>
    );
  }
  return <div className="w-8 h-8 rounded-full bg-slate-300" aria-hidden="true" />;
}

interface Props {
  config: LessonPinsConfig;
  storageKey: string;
  onAllVisited?: () => void;
}

export const InteractivePins: React.FC<Props> = ({ config, storageKey, onAllVisited }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`dba_pins_${storageKey}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) setVisited(new Set(arr.filter((x) => typeof x === 'string')));
      }
    } catch { /* ignore */ }
  }, [storageKey]);

  const persist = (next: Set<string>) => {
    setVisited(next);
    try { localStorage.setItem(`dba_pins_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
  };

  const allVisited = useMemo(() => config.pins.length > 0 && config.pins.every(p => visited.has(p.id)), [config.pins, visited]);

  useEffect(() => {
    if (allVisited) onAllVisited?.();
  }, [allVisited, onAllVisited]);

  const openPin = (id: string) => {
    setActiveId((prev) => (prev === id ? prev : id));
    if (!visited.has(id)) {
      const next = new Set(visited);
      next.add(id);
      persist(next);
    }
  };

  const activePin = config.pins.find(p => p.id === activeId) || null;
  const visitedCount = config.pins.filter(p => visited.has(p.id)).length;

  return (
    <section className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950/20 p-5 sm:p-6 my-4" aria-label={config.title || 'Interacción de pines'}>
      {config.title && <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{config.title}</h3>}
      {config.instruction && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{config.instruction}</p>}

      <div className="mt-5 flex flex-wrap justify-center gap-6 sm:gap-10">
        {config.pins.map((pin) => {
          const isVisited = visited.has(pin.id);
          const isActive = activeId === pin.id;
          return (
            <div key={pin.id} className="flex flex-col items-center gap-2 w-28 sm:w-32">
              <button
                type="button"
                onClick={() => openPin(pin.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPin(pin.id); } }}
                aria-pressed={isActive}
                aria-label={`${pin.title}${isVisited ? ', visitado' : ', sin visitar'}`}
                className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 flex items-center justify-center transition-all focus:outline-none focus:ring-4 focus:ring-blue-300 dark:focus:ring-blue-700 ${isActive ? 'border-blue-500 bg-white dark:bg-slate-800 shadow-lg scale-105' : 'border-blue-900/20 bg-white dark:bg-slate-800 hover:border-blue-400 hover:shadow-md'}`}
              >
                <PinIcon icon={pin.icon} />
                {isVisited && (
                  <span className="absolute -top-1 -right-1 bg-white dark:bg-slate-900 rounded-full">
                    <CheckCircle2 className="w-6 h-6 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  </span>
                )}
              </button>
              <span className={`text-sm font-semibold text-center ${isActive ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-200'}`}>{pin.title}</span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 min-h-[72px]">
        {activePin ? (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 p-4 text-sm text-slate-700 dark:text-slate-200 shadow-sm">
            <p className="font-semibold text-blue-800 dark:text-blue-300 mb-1">{activePin.title}</p>
            <p>{activePin.text}</p>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
            Selecciona un pin para ver la información.
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>{visitedCount} de {config.pins.length} visitados</span>
        {allVisited && <span className="font-semibold text-emerald-600 dark:text-emerald-400">✓ Completado</span>}
      </div>
    </section>
  );
};
