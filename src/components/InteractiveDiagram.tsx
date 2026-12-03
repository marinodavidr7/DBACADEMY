import React, { useState } from 'react';
import { Box, CheckCircle2, Sparkles } from 'lucide-react';
import type { DiagramFace, LessonDiagramConfig } from '../data/lessonInteractions';

interface Props {
  config: LessonDiagramConfig;
  storageKey: string;
}

const IsometricCubeSvg: React.FC<{
  faces: DiagramFace[];
  activeId: string | null;
  onSelect: (id: string) => void;
}> = ({ faces, activeId, onSelect }) => {
  const top = faces[0];
  const left = faces[1];
  const right = faces[2];

  const fillFor = (face: DiagramFace | undefined, fallback: string) => {
    if (!face) return fallback;
    const isAct = activeId === face.id;
    return isAct ? face.color : `${face.color}55`;
  };

  const strokeFor = (face: DiagramFace | undefined) => {
    if (!face) return '#94a3b8';
    return activeId === face.id ? '#ffffff' : face.color;
  };

  return (
    <svg
      viewBox="0 0 260 230"
      className="w-full max-w-[240px] mx-auto select-none drop-shadow-sm"
      role="img"
      aria-label="Cubo interactivo de los tres principios de seguridad"
    >
      {/* Top Face */}
      {top && (
        <g
          role="button"
          tabIndex={0}
          aria-label={top.title}
          onClick={() => onSelect(top.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(top.id);
            }
          }}
          className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
        >
          <polygon
            points="130,22 222,68 130,114 38,68"
            fill={fillFor(top, '#2563eb')}
            stroke={strokeFor(top)}
            strokeWidth={activeId === top.id ? 3 : 1.75}
            strokeLinejoin="round"
          />
          <text
            x="130"
            y="72"
            textAnchor="middle"
            className="fill-white font-bold text-[11px] pointer-events-none"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}
          >
            {top.title.slice(0, 16)}
          </text>
        </g>
      )}

      {/* Left Face */}
      {left && (
        <g
          role="button"
          tabIndex={0}
          aria-label={left.title}
          onClick={() => onSelect(left.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(left.id);
            }
          }}
          className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
        >
          <polygon
            points="38,68 130,114 130,206 38,160"
            fill={fillFor(left, '#059669')}
            stroke={strokeFor(left)}
            strokeWidth={activeId === left.id ? 3 : 1.75}
            strokeLinejoin="round"
          />
          <text
            x="84"
            y="140"
            textAnchor="middle"
            transform="rotate(26, 84, 140)"
            className="fill-white font-bold text-[11px] pointer-events-none"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}
          >
            {left.title.slice(0, 15)}
          </text>
        </g>
      )}

      {/* Right Face */}
      {right && (
        <g
          role="button"
          tabIndex={0}
          aria-label={right.title}
          onClick={() => onSelect(right.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(right.id);
            }
          }}
          className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
        >
          <polygon
            points="130,114 222,68 222,160 130,206"
            fill={fillFor(right, '#d97706')}
            stroke={strokeFor(right)}
            strokeWidth={activeId === right.id ? 3 : 1.75}
            strokeLinejoin="round"
          />
          <text
            x="176"
            y="140"
            textAnchor="middle"
            transform="rotate(-26, 176, 140)"
            className="fill-white font-bold text-[11px] pointer-events-none"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}
          >
            {right.title.slice(0, 15)}
          </text>
        </g>
      )}
    </svg>
  );
};

export const InteractiveDiagram: React.FC<Props> = ({ config, storageKey }) => {
  const [activeId, setActiveId] = useState<string | null>(() => config.faces[0]?.id ?? null);
  const [visited, setVisited] = useState<Set<string>>(() => {
    const s = new Set<string>();
    try {
      const raw = localStorage.getItem(`dba_diagram_${storageKey}`);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        arr.filter((x) => typeof x === 'string').forEach((x) => s.add(x));
      }
    } catch {
      /* ignore */
    }
    if (config.faces[0]?.id) s.add(config.faces[0].id);
    return s;
  });

  const open = (id: string) => {
    setActiveId(id);
    if (!visited.has(id)) {
      const next = new Set(visited);
      next.add(id);
      setVisited(next);
      try {
        localStorage.setItem(`dba_diagram_${storageKey}`, JSON.stringify(Array.from(next)));
      } catch {
        /* ignore */
      }
    }
  };

  const active = config.faces.find((f) => f.id === activeId) || null;
  const allVisited = config.faces.length > 0 && config.faces.every((f) => visited.has(f.id));
  const pct = config.faces.length > 0 ? Math.round((visited.size / config.faces.length) * 100) : 0;

  return (
    <section
      className="rounded-2xl border border-cyan-200/80 dark:border-cyan-900/50 bg-gradient-to-br from-slate-50 via-white to-cyan-50/40 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-cyan-950/20 p-5 sm:p-6 my-4 shadow-xs"
      aria-label={config.title || 'Diagrama interactivo'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            Modelo Interactivo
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
          {visited.size}/{config.faces.length} caras
          {allVisited && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
        </span>
      </div>

      <div className="mt-3 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-center">
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-900/95 p-4 flex flex-col items-center justify-center">
          <IsometricCubeSvg faces={config.faces} activeId={activeId} onSelect={open} />
          <p className="mt-1 text-[11px] text-slate-400 text-center">
            Haz clic en cada cara del cubo
          </p>
        </div>

        <div className="space-y-3 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {config.faces.map((face) => {
              const isActive = activeId === face.id;
              const isVisited = visited.has(face.id);
              return (
                <button
                  key={face.id}
                  type="button"
                  onClick={() => open(face.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      open(face.id);
                    }
                  }}
                  aria-pressed={isActive}
                  aria-label={`${face.title}${isVisited ? ', visitado' : ''}`}
                  className={`relative rounded-xl border-2 p-3 text-left transition-all focus:outline-none focus:ring-4 focus:ring-cyan-200 dark:focus:ring-cyan-800 ${
                    isActive
                      ? 'shadow-md scale-[1.01]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:shadow-xs'
                  }`}
                  style={{
                    borderColor: isActive ? face.color : undefined,
                    backgroundColor: isActive ? `${face.color}14` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {face.title}
                    </span>
                    {isVisited && (
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        style={{ color: face.color }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-2 h-1.5 rounded-full" style={{ backgroundColor: face.color }} />
                </button>
              );
            })}
          </div>

          <div className="min-h-[112px]">
            {active ? (
              <div
                className="rounded-xl border border-l-4 p-4 text-sm bg-white dark:bg-slate-900/90 shadow-xs"
                style={{
                  borderColor: `${active.color}44`,
                  borderLeftColor: active.color,
                }}
              >
                <p className="font-bold text-base" style={{ color: active.color }}>
                  {active.title}
                </p>
                <p className="mt-1.5 text-slate-700 dark:text-slate-200 leading-relaxed">
                  {active.text}
                </p>
                {active.example && (
                  <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: active.color }} />
                    <span>
                      <strong className="font-semibold">Ejemplo práctico:</strong>{' '}
                      {active.example.replace(/^Ejemplo:\s*/i, '')}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
                Selecciona una cara para ver su explicación.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
