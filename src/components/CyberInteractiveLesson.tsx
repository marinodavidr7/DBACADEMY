import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Layers,
  LayoutList,
  ShieldCheck,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { InteractiveAccordion, type AccordionItem } from './InteractiveAccordion';
import { NarrativeCarousel, type NarrativeSlide } from './NarrativeCarousel';
import { FlipCardGroup, type FlipCardItem } from './FlipCard';
import { FormattedTheoryContent } from './FormattedTheoryContent';
import { normalizarUrlImagen } from '../utils/imageUtils';
import {
  buildAutoFlipCards,
  parseCyberSections,
  type CyberSectionKind,
} from '../utils/cyberLessonParser';

interface Props {
  content: string;
  lessonId: string;
  storageKey: string;
  hasExternalFlipCards?: boolean;
  onPreviewImage?: (img: { url: string; alt: string }) => void;
}

type ViewMode = 'accordion' | 'continuous';

const SECTION_STYLE: Record<
  CyberSectionKind,
  { border: string; headerBg: string; badge: string; badgeLabel: string; icon: React.ReactNode }
> = {
  theory: {
    border: 'border-slate-200 dark:border-slate-800',
    headerBg: 'bg-slate-50/70 dark:bg-slate-900/60',
    badge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
    badgeLabel: 'Concepto',
    icon: <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
  },
  summary: {
    border: 'border-emerald-200/90 dark:border-emerald-800/60',
    headerBg: 'bg-emerald-50/60 dark:bg-emerald-950/25',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    badgeLabel: 'Para recordar',
    icon: <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
  },
  case: {
    border: 'border-cyan-200/90 dark:border-cyan-800/60',
    headerBg: 'bg-cyan-50/60 dark:bg-cyan-950/25',
    badge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300',
    badgeLabel: 'Caso práctico',
    icon: <Briefcase className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
  },
  alert: {
    border: 'border-amber-200/90 dark:border-amber-800/60',
    headerBg: 'bg-amber-50/60 dark:bg-amber-950/25',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    badgeLabel: 'Atención',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  comparison: {
    border: 'border-indigo-200/90 dark:border-indigo-800/60',
    headerBg: 'bg-indigo-50/60 dark:bg-indigo-950/25',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
    badgeLabel: 'Comparativa',
    icon: <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
  },
};

function renderMarkdownBody(
  md: string,
  onPreviewImage?: (img: { url: string; alt: string }) => void
): React.ReactNode {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];
  let buf: string[] = [];

  const flush = () => {
    const txt = buf.join('\n').trim();
    if (txt) nodes.push(<FormattedTheoryContent key={`t-${nodes.length}`} text={txt} />);
    buf = [];
  };

  for (const raw of lines) {
    const t = raw.trim();
    const img = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img) {
      flush();
      const src = normalizarUrlImagen(img[2]);
      const alt = img[1] || 'Imagen de la lección';
      if (src) {
        nodes.push(
          <figure
            key={`img-${nodes.length}`}
            className="my-3 rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden bg-slate-50 dark:bg-slate-900/70 shadow-xs"
          >
            {onPreviewImage ? (
              <button
                type="button"
                onClick={() => onPreviewImage({ url: src, alt })}
                className="group relative block w-full bg-white dark:bg-slate-950 text-left focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <img
                  src={src}
                  alt={alt}
                  loading="lazy" decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[440px] object-contain mx-auto block"
                />
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5">
                  <ZoomIn className="w-3.5 h-3.5" />
                  Ampliar
                </span>
              </button>
            ) : (
              <img
                src={src}
                alt={alt}
                loading="lazy" decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[440px] object-contain mx-auto block bg-white dark:bg-slate-950"
              />
            )}
            {img[1] && (
              <figcaption className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80">
                {img[1]}
              </figcaption>
            )}
          </figure>
        );
      }
      continue;
    }

    const h4 = t.match(/^####\s+(.+)/);
    if (h4) {
      flush();
      nodes.push(
        <h4
          key={`h4-${nodes.length}`}
          className="text-sm font-bold text-slate-900 dark:text-cyan-300 mt-3 mb-1 flex items-center gap-1.5"
        >
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0" aria-hidden="true" />
          <span>{h4[1]}</span>
        </h4>
      );
      continue;
    }

    buf.push(raw);
  }
  flush();
  return <div className="space-y-2.5">{nodes}</div>;
}

export const CyberInteractiveLesson: React.FC<Props> = ({
  content,
  lessonId,
  storageKey,
  hasExternalFlipCards = false,
  onPreviewImage,
}) => {
  const parsed = useMemo(() => parseCyberSections(content), [content]);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem('dba_cyber_view_mode');
      return saved === 'continuous' ? 'continuous' : 'accordion';
    } catch {
      return 'accordion';
    }
  });

  const [visitedStats, setVisitedStats] = useState<{ visited: number; total: number }>({
    visited: parsed.sections.length > 0 ? 1 : 0,
    total: parsed.sections.length,
  });

  useEffect(() => {
    setVisitedStats({
      visited: parsed.sections.length > 0 ? 1 : 0,
      total: parsed.sections.length,
    });
  }, [lessonId, parsed.sections.length]);

  const handleModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('dba_cyber_view_mode', mode);
    } catch {
      /* ignore */
    }
  };

  const handleVisitedChange = useCallback((visited: number, total: number) => {
    setVisitedStats({ visited, total });
  }, []);

  const accordionItems: AccordionItem[] = useMemo(
    () =>
      parsed.sections.map((s, i) => ({
        id: `${lessonId}-s-${i}`,
        title: s.title,
        kind: s.kind,
        content: renderMarkdownBody(s.body, onPreviewImage),
      })),
    [parsed.sections, lessonId, onPreviewImage]
  );

  const narrativeSlides: NarrativeSlide[] = useMemo(
    () =>
      parsed.trailingImages.map((img, i) => ({
        id: `${lessonId}-n-${i}`,
        image: img.src,
        imageAlt: img.alt,
        caption: img.alt,
      })),
    [parsed.trailingImages, lessonId]
  );

  const flipCards: FlipCardItem[] = useMemo(() => {
    if (hasExternalFlipCards) return [];
    return buildAutoFlipCards(parsed.sections).map((c) => ({
      id: c.id,
      frontLabel: c.frontLabel,
      backLabel: c.backLabel,
      front: c.frontBody ? (
        <span>
          <strong className="block mb-1">{c.frontTitle}</strong>
          {c.frontBody}
        </span>
      ) : (
        <span className="font-bold">{c.frontTitle}</span>
      ),
      back: c.backTitle ? (
        <span>
          <strong className="block mb-1">{c.backTitle}</strong>
          {c.backBody}
        </span>
      ) : (
        <span>{c.backBody}</span>
      ),
    }));
  }, [parsed.sections, hasExternalFlipCards]);

  return (
    <div className="space-y-4">
      {/* Cyber Lesson Control & Briefing Strip */}
      <div className="rounded-xl border border-cyan-200/80 dark:border-cyan-900/50 bg-gradient-to-r from-slate-50 via-cyan-50/40 to-emerald-50/30 dark:from-[#0B1120] dark:via-[#0F172A] dark:to-cyan-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-700 dark:text-cyan-300">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Guía interactiva</span>
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">•</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            ~{parsed.readingMinutes} min
          </span>
          {parsed.sections.length > 0 && (
            <>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {viewMode === 'continuous'
                  ? `${parsed.sections.length} secciones`
                  : `${visitedStats.visited}/${visitedStats.total} exploradas`}
              </span>
            </>
          )}
        </div>

        {parsed.sections.length > 0 && (
          <div
            role="group"
            aria-label="Modo de lectura"
            className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 gap-0.5"
          >
            <button
              type="button"
              onClick={() => handleModeChange('accordion')}
              aria-pressed={viewMode === 'accordion'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                viewMode === 'accordion'
                  ? 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Acordeón</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('continuous')}
              aria-pressed={viewMode === 'continuous'}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                viewMode === 'continuous'
                  ? 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Lectura continua</span>
            </button>
          </div>
        )}
      </div>

      {/* Intro Briefing */}
      {parsed.intro.trim() && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-cyan-600 dark:border-l-cyan-400 bg-white dark:bg-[#0D1424] p-4 sm:p-6 shadow-xs">
          {renderMarkdownBody(parsed.intro, onPreviewImage)}
        </div>
      )}

      {/* Sections: Accordion OR Continuous Cards */}
      {accordionItems.length > 0 &&
        (viewMode === 'accordion' ? (
          <InteractiveAccordion
            items={accordionItems}
            storageKey={`${storageKey}__acc`}
            title="Contenido de la lección"
            defaultOpenFirst
            onVisitedChange={handleVisitedChange}
          />
        ) : (
          <div className="space-y-4">
            {parsed.sections.map((s, idx) => {
              const st = SECTION_STYLE[s.kind];
              const num = String(idx + 1).padStart(2, '0');
              return (
                <article
                  key={`${lessonId}-cont-${idx}`}
                  className={`rounded-2xl border ${st.border} bg-white dark:bg-[#0D1424] overflow-hidden shadow-xs`}
                >
                  <div
                    className={`px-4 py-3 sm:px-5 border-b border-slate-200/80 dark:border-slate-800/80 ${st.headerBg} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {num}
                      </span>
                      {st.icon}
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {s.title}
                      </h3>
                    </div>
                    <span
                      className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${st.badge}`}
                    >
                      {st.badgeLabel}
                    </span>
                  </div>
                  <div className="p-4 sm:p-5">{renderMarkdownBody(s.body, onPreviewImage)}</div>
                </article>
              );
            })}
          </div>
        ))}

      {/* Auto-generated Flip Cards (only when lesson doesn't already provide dedicated flip-cards) */}
      {flipCards.length > 0 && (
        <FlipCardGroup
          items={flipCards}
          storageKey={`${storageKey}__flip`}
          title="Comparación y conceptos clave"
        />
      )}

      {/* Trailing Narrative Media Carousel */}
      {narrativeSlides.length > 0 && (
        <NarrativeCarousel
          slides={narrativeSlides}
          storageKey={`${storageKey}__narr`}
          title="Galería y recursos visuales"
        />
      )}
    </div>
  );
};
