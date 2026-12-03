import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Images, PlayCircle } from 'lucide-react';
import { normalizarUrlImagen } from '../utils/imageUtils';

export interface NarrativeSlide {
  id: string;
  image?: string;
  imageAlt?: string;
  caption?: string;
  text?: string;
  videoUrl?: string;
  audioUrl?: string;
}

interface Props {
  slides: NarrativeSlide[];
  title?: string;
  storageKey: string;
}

function toEmbed(url?: string): string | null {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

export const NarrativeCarousel: React.FC<Props> = ({ slides, title, storageKey }) => {
  const [idx, setIdx] = useState(0);
  const [playingMedia, setPlayingMedia] = useState<Record<string, boolean>>({});
  if (slides.length === 0) return null;

  const safeIdx = Math.min(idx, slides.length - 1);
  const slide = slides[safeIdx];
  const imgSrc = slide.image ? normalizarUrlImagen(slide.image) || slide.image : undefined;

  const go = (next: number) => {
    const n = (next + slides.length) % slides.length;
    setIdx(n);
    try {
      localStorage.setItem(`dba_narr_${storageKey}`, String(n));
    } catch {
      /* ignore */
    }
  };

  const embed = toEmbed(slide.videoUrl);
  const isPlaying = !!playingMedia[slide.id];

  return (
    <section
      className="my-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden shadow-xs"
      aria-label={title || 'Narrativa'}
      onKeyDown={(e) => {
        if (slides.length <= 1) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          go(safeIdx - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          go(safeIdx + 1);
        }
      }}
    >
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Images className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {title || 'Galería visual de la lección'}
          </h3>
        </div>
        {slides.length > 1 && (
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
            {safeIdx + 1} / {slides.length}
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5">
        <div className="relative rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          {slide.videoUrl ? (
            embed && isPlaying ? (
              <div className="aspect-video">
                <iframe
                  src={embed}
                  title={slide.caption || slide.imageAlt || 'Video'}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPlayingMedia((p) => ({ ...p, [slide.id]: true }))}
                className="w-full aspect-video flex flex-col items-center justify-center gap-3 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 focus:outline-none focus:ring-4 focus:ring-inset focus:ring-cyan-300 dark:focus:ring-cyan-700"
              >
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={slide.imageAlt || slide.caption || ''}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-60"
                    loading="lazy" decoding="async"
                  />
                ) : null}
                <PlayCircle className="w-16 h-16 relative z-10 text-cyan-600 dark:text-cyan-400" />
                <span className="relative z-10 text-sm font-semibold">Reproducir video</span>
              </button>
            )
          ) : slide.audioUrl ? (
            <div className="p-6 flex flex-col items-center gap-3">
              {imgSrc && (
                <img
                  src={imgSrc}
                  alt={slide.imageAlt || slide.caption || ''}
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-auto rounded-lg object-contain"
                  loading="lazy" decoding="async"
                />
              )}
              <audio controls className="w-full max-w-md" src={slide.audioUrl} preload="none" />
            </div>
          ) : imgSrc ? (
            <img
              src={imgSrc}
              alt={slide.imageAlt || slide.caption || `Imagen ${safeIdx + 1}`}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[480px] object-contain mx-auto"
              loading="lazy" decoding="async"
            />
          ) : (
            <div className="p-8 text-center text-slate-500">Sin medio</div>
          )}
        </div>

        {(slide.caption || slide.text) && (
          <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-4 py-3 text-sm text-slate-700 dark:text-slate-200">
            {slide.caption && <p className="font-semibold text-slate-900 dark:text-slate-100">{slide.caption}</p>}
            {slide.text && (
              <p className="mt-1 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{slide.text}</p>
            )}
          </div>
        )}

        {slides.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => go(safeIdx - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Diapositivas">
              {slides.map((s, sIdx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={sIdx === safeIdx}
                  aria-label={`Diapositiva ${sIdx + 1}`}
                  onClick={() => go(sIdx)}
                  className={`h-2 rounded-full transition-all ${
                    sIdx === safeIdx
                      ? 'w-6 bg-cyan-600 dark:bg-cyan-400'
                      : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              aria-label="Siguiente"
              onClick={() => go(safeIdx + 1)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              Siguiente <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
