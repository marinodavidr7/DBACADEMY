import React, { useEffect, useId, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import type { CyberSectionKind } from '../utils/cyberLessonParser';

export interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
  image?: string;
  imageAlt?: string;
  kind?: CyberSectionKind;
}

interface Props {
  items: AccordionItem[];
  storageKey: string;
  title?: string;
  defaultOpenFirst?: boolean;
  onVisitedChange?: (visitedCount: number, totalCount: number) => void;
}

const KIND_BADGE: Record<CyberSectionKind, { label: string; cls: string } | null> = {
  theory: null,
  summary: {
    label: 'Clave',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
  },
  case: {
    label: 'Caso práctico',
    cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/70',
  },
  alert: {
    label: 'Atención',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
  },
  comparison: {
    label: 'Comparativa',
    cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
  },
};

export const InteractiveAccordion: React.FC<Props> = ({
  items,
  storageKey,
  title,
  defaultOpenFirst = true,
  onVisitedChange,
}) => {
  const uid = useId();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [visited, setVisited] = useState<Set<string>>(new Set());

  useEffect(() => {
    let nextOpen = new Set<string>();
    let nextVisited = new Set<string>();
    try {
      const rawOpen = localStorage.getItem(`dba_acc_${storageKey}`);
      if (rawOpen !== null) {
        const arr = JSON.parse(rawOpen);
        if (Array.isArray(arr)) {
          nextOpen = new Set(arr.filter((x) => typeof x === 'string'));
        }
      } else if (defaultOpenFirst && items[0]) {
        nextOpen.add(items[0].id);
      }

      const rawVisited = localStorage.getItem(`dba_acc_visited_${storageKey}`);
      if (rawVisited) {
        const vArr = JSON.parse(rawVisited);
        if (Array.isArray(vArr)) {
          nextVisited = new Set(vArr.filter((x) => typeof x === 'string'));
        }
      }
      nextOpen.forEach((id) => nextVisited.add(id));
    } catch {
      if (defaultOpenFirst && items[0]) {
        nextOpen.add(items[0].id);
        nextVisited.add(items[0].id);
      }
    }
    setOpen(nextOpen);
    setVisited(nextVisited);
  }, [storageKey, defaultOpenFirst, items]);

  const visitedCount = useMemo(
    () => items.filter((it) => visited.has(it.id)).length,
    [items, visited]
  );

  useEffect(() => {
    onVisitedChange?.(visitedCount, items.length);
  }, [visitedCount, items.length, onVisitedChange]);

  const persistOpen = (next: Set<string>, nextVisited: Set<string>) => {
    setOpen(next);
    setVisited(nextVisited);
    try {
      localStorage.setItem(`dba_acc_${storageKey}`, JSON.stringify(Array.from(next)));
      localStorage.setItem(`dba_acc_visited_${storageKey}`, JSON.stringify(Array.from(nextVisited)));
    } catch {
      /* ignore */
    }
  };

  const toggle = (id: string) => {
    const next = new Set(open);
    const nextVisited = new Set(visited);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
      nextVisited.add(id);
    }
    persistOpen(next, nextVisited);
  };

  const allExpanded = items.length > 0 && items.every((it) => open.has(it.id));

  const toggleAll = () => {
    if (allExpanded) {
      persistOpen(new Set(), visited);
    } else {
      const allIds = new Set(items.map((it) => it.id));
      const nextVisited = new Set(visited);
      allIds.forEach((id) => nextVisited.add(id));
      persistOpen(allIds, nextVisited);
    }
  };

  const progressPct = items.length > 0 ? Math.round((visitedCount / items.length) * 100) : 0;

  return (
    <section
      className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-xs"
      aria-label={title || 'Acordeón'}
    >
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-block w-1.5 h-5 rounded-full bg-cyan-600 dark:bg-cyan-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {title || 'Contenido de la lección'}
            </h3>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {visitedCount}/{items.length} exploradas
            </span>
            {items.length > 1 && (
              <button
                type="button"
                onClick={toggleAll}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {allExpanded ? (
                  <>
                    <ChevronsDownUp className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Colapsar todo</span>
                  </>
                ) : (
                  <>
                    <ChevronsUpDown className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>Expandir todo</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
        {items.length > 1 && (
          <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
        {items.map((item, idx) => {
          const isOpen = open.has(item.id);
          const isVisited = visited.has(item.id);
          const panelId = `${uid}-${item.id}-panel`;
          const btnId = `${uid}-${item.id}-btn`;
          const badge = item.kind ? KIND_BADGE[item.kind] : null;
          const numLabel = String(idx + 1).padStart(2, '0');

          return (
            <div
              key={item.id}
              className={isOpen ? 'bg-cyan-50/20 dark:bg-cyan-950/10' : ''}
            >
              <h3 className="m-0">
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggle(item.id);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-500 transition-colors"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono text-xs font-bold shrink-0 border transition-colors ${
                        isOpen
                          ? 'bg-cyan-600 text-white border-cyan-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                          : isVisited
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {numLabel}
                    </span>
                    <span className="text-sm sm:text-[15px] font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                      {item.title}
                    </span>
                    {badge && (
                      <span
                        className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide shrink-0 ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {isVisited && !isOpen && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    )}
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-cyan-600 dark:text-cyan-400' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className="px-4 pb-5 sm:px-5 sm:pl-[3.75rem] text-sm text-slate-700 dark:text-slate-200"
              >
                {isOpen && (
                  <div className="space-y-3 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                    <div className="pt-2 max-w-none">{item.content}</div>
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.imageAlt || item.title}
                        className="max-w-full h-auto rounded-xl border border-slate-200 dark:border-slate-700"
                        loading="lazy" decoding="async"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
