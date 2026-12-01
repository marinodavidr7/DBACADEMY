import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { LessonDiagramConfig } from '../data/lessonInteractions';

interface Props {
  config: LessonDiagramConfig;
  storageKey: string;
}

export const InteractiveDiagram: React.FC<Props> = ({ config, storageKey }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(`dba_diagram_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
    } catch { return new Set(); }
  });

  const open = (id: string) => {
    setActiveId(id);
    if (!visited.has(id)) {
      const next = new Set(visited);
      next.add(id);
      setVisited(next);
      try { localStorage.setItem(`dba_diagram_${storageKey}`, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
    }
  };

  const active = config.faces.find(f => f.id === activeId) || null;
  const allVisited = config.faces.length > 0 && config.faces.every(f => visited.has(f.id));

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 my-4" aria-label={config.title || 'Diagrama interactivo'}>
      {config.title && <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{config.title}</h3>}
      {config.instruction && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{config.instruction}</p>}

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {config.faces.map((face) => {
          const isActive = activeId === face.id;
          const isVisited = visited.has(face.id);
          return (
            <button
              key={face.id}
              type="button"
              onClick={() => open(face.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(face.id); } }}
              aria-pressed={isActive}
              aria-label={`${face.title}${isVisited ? ', visitado' : ''}`}
              className={`relative rounded-xl border-2 p-4 text-left transition-all focus:outline-none focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 ${isActive ? 'shadow-md scale-[1.01]' : 'hover:shadow-sm'}`}
              style={{ borderColor: isActive ? face.color : undefined, backgroundColor: isActive ? `${face.color}10` : undefined }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{face.title}</span>
                {isVisited && <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />}
              </div>
              <div className="mt-2 h-1.5 rounded-full" style={{ backgroundColor: face.color }} />
            </button>
          );
        })}
      </div>

      <div className="mt-4 min-h-[88px]">
        {active ? (
          <div className="rounded-lg border p-4 text-sm bg-slate-50 dark:bg-slate-800/50" style={{ borderColor: `${active.color}55` }}>
            <p className="font-semibold" style={{ color: active.color }}>{active.title}</p>
            <p className="mt-1 text-slate-700 dark:text-slate-200">{active.text}</p>
            {active.example && <p className="mt-2 text-slate-600 dark:text-slate-300"><span className="font-medium">Ejemplo:</span> {active.example.replace(/^Ejemplo:\s*/,'')}</p>}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
            Selecciona una cara para ver su explicación.
          </div>
        )}
      </div>

      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {visited.size}/{config.faces.length} explorados {allVisited && <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-2">✓ Completado</span>}
      </div>
    </section>
  );
};
