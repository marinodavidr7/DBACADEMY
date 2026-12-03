import React, { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, Landmark, Shield, UserCheck } from 'lucide-react';
import type { LessonPin, LessonPinsConfig } from '../data/lessonInteractions';

function PinEmblem({ icon, active }: { icon: LessonPin['icon']; active: boolean }) {
  const baseCls = 'w-7 h-7 transition-transform duration-200';
  if (icon === 'personal') {
    return <UserCheck className={`${baseCls} ${active ? 'text-emerald-600 dark:text-emerald-400 scale-110' : 'text-emerald-600/80 dark:text-emerald-400/80'}`} aria-hidden="true" />;
  }
  if (icon === 'organizational' || icon === 'building' || icon === 'people') {
    return <Building2 className={`${baseCls} ${active ? 'text-cyan-600 dark:text-cyan-400 scale-110' : 'text-cyan-600/80 dark:text-cyan-400/80'}`} aria-hidden="true" />;
  }
  if (icon === 'government') {
    return <Landmark className={`${baseCls} ${active ? 'text-amber-600 dark:text-amber-400 scale-110' : 'text-amber-600/80 dark:text-amber-400/80'}`} aria-hidden="true" />;
  }
  return <Shield className={`${baseCls} ${active ? 'text-cyan-600 dark:text-cyan-400 scale-110' : 'text-slate-500'}`} aria-hidden="true" />;
}

function getPinAccent(icon: LessonPin['icon']): { ring: string; badge: string; bar: string } {
  if (icon === 'personal') {
    return {
      ring: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 shadow-emerald-500/15',
      badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
      bar: 'border-l-emerald-500',
    };
  }
  if (icon === 'government') {
    return {
      ring: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/35 shadow-amber-500/15',
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
      bar: 'border-l-amber-500',
    };
  }
  return {
    ring: 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/35 shadow-cyan-500/15',
    badge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300',
    bar: 'border-l-cyan-500',
  };
}

interface Props {
  config: LessonPinsConfig;
  storageKey: string;
  onAllVisited?: () => void;
}

export const InteractivePins: React.FC<Props> = ({ config, storageKey, onAllVisited }) => {
  const [activeId, setActiveId] = useState<string | null>(() => config.pins[0]?.id ?? null);
  const [visited, setVisited] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (config.pins[0]?.id) initial.add(config.pins[0].id);
    return initial;
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`dba_pins_${storageKey}`);
      const next = new Set<string>();
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.filter((x) => typeof x === 'string').forEach((id) => next.add(id));
        }
      }
      if (config.pins[0]?.id) next.add(config.pins[0].id);
      setVisited(next);
      setActiveId((prev) => prev ?? config.pins[0]?.id ?? null);
    } catch {
      /* ignore */
    }
  }, [storageKey, config.pins]);

  const persist = (next: Set<string>) => {
    setVisited(next);
    try {
      localStorage.setItem(`dba_pins_${storageKey}`, JSON.stringify(Array.from(next)));
    } catch {
      /* ignore */
    }
  };

  const allVisited = useMemo(
    () => config.pins.length > 0 && config.pins.every((p) => visited.has(p.id)),
    [config.pins, visited]
  );

  useEffect(() => {
    if (allVisited) onAllVisited?.();
  }, [allVisited, onAllVisited]);

  const openPin = (id: string) => {
    setActiveId(id);
    if (!visited.has(id)) {
      const next = new Set(visited);
      next.add(id);
      persist(next);
    }
  };

  const handleKeyNav = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextPin = config.pins[(idx + 1) % config.pins.length];
      if (nextPin) openPin(nextPin.id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevPin = config.pins[(idx - 1 + config.pins.length) % config.pins.length];
      if (prevPin) openPin(prevPin.id);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPin(config.pins[idx].id);
    }
  };

  const activePin = config.pins.find((p) => p.id === activeId) || null;
  const visitedCount = config.pins.filter((p) => visited.has(p.id)).length;
  const pct = config.pins.length > 0 ? Math.round((visitedCount / config.pins.length) * 100) : 0;

  return (
    <section
      className="rounded-2xl border border-cyan-200/80 dark:border-cyan-900/50 bg-gradient-to-br from-slate-50 via-white to-cyan-50/50 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-cyan-950/20 p-5 sm:p-6 my-4 shadow-xs"
      aria-label={config.title || 'Interacción de pines'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Capas de Protección
          </span>
          {config.title && (
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {config.title}
            </h3>
          )}
          {config.instruction && (
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {config.instruction}
            </p>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
          {visitedCount}/{config.pins.length} niveles
          {allVisited && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
        </span>
      </div>

      <div className="mt-3 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {config.pins.map((pin, idx) => {
          const isVisited = visited.has(pin.id);
          const isActive = activeId === pin.id;
          const accent = getPinAccent(pin.icon);

          return (
            <button
              key={pin.id}
              type="button"
              onClick={() => openPin(pin.id)}
              onKeyDown={(e) => handleKeyNav(idx, e)}
              aria-pressed={isActive}
              aria-label={`${pin.title}${isVisited ? ', visitado' : ', sin visitar'}`}
              className={`relative rounded-xl border-2 p-4 flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2.5 transition-all focus:outline-none focus:ring-4 focus:ring-cyan-300 dark:focus:ring-cyan-700 ${
                isActive
                  ? `${accent.ring} shadow-md`
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-cyan-300 dark:hover:border-cyan-700 hover:shadow-xs'
              }`}
            >
              <div className="relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 shrink-0 shadow-xs">
                <PinEmblem icon={pin.icon} active={isActive} />
                {isVisited && (
                  <span className="absolute -top-1.5 -right-1.5 bg-white dark:bg-slate-900 rounded-full">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="min-w-0 text-left sm:text-center">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Nivel {idx + 1}
                </span>
                <span
                  className={`text-sm font-bold ${
                    isActive
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {pin.title}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 min-h-[84px]">
        {activePin ? (
          <div
            className={`rounded-xl border border-slate-200 dark:border-slate-700/80 border-l-4 ${getPinAccent(activePin.icon).bar} bg-white dark:bg-slate-900/90 p-4 text-sm text-slate-700 dark:text-slate-200 shadow-xs`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getPinAccent(activePin.icon).badge}`}
              >
                Nivel {activePin.title}
              </span>
            </div>
            <p className="leading-relaxed">{activePin.text}</p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
            Selecciona un nivel para explorar su alcance.
          </div>
        )}
      </div>
    </section>
  );
};
