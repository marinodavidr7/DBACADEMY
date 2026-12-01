import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, PlayCircle } from 'lucide-react';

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
  const go = (next: number) => {
    const n = (next + slides.length) % slides.length;
    setIdx(n);
    try { localStorage.setItem(`dba_narr_${storageKey}`, String(n)); } catch { /* ignore */ }
  };

  const embed = toEmbed(slide.videoUrl);
  const isPlaying = !!playingMedia[slide.id];

  return (
    <section className="my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden" aria-label={title || 'Narrativa'}>
      {title && <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100">{title}</div>}
      <div className="p-4">
        <div className="relative rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          {slide.videoUrl ? (
            embed && isPlaying ? (
              <div className="aspect-video">
                <iframe src={embed} title={slide.caption || slide.imageAlt || 'Video'} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
              </div>
            ) : (
              <button type="button" onClick={() => setPlayingMedia(p => ({ ...p, [slide.id]: true }))} className="w-full aspect-video flex flex-col items-center justify-center gap-3 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 focus:outline-none focus:ring-4 focus:ring-inset focus:ring-blue-300 dark:focus:ring-blue-700">
                {slide.image ? <img src={slide.image} alt={slide.imageAlt || slide.caption || ''} className="absolute inset-0 w-full h-full object-cover opacity-60" loading="lazy" /> : null}
                <PlayCircle className="w-16 h-16 relative z-10 text-blue-600 dark:text-blue-400" />
                <span className="relative z-10 text-sm font-medium">Reproducir video</span>
              </button>
            )
          ) : slide.audioUrl ? (
            <div className="p-6 flex flex-col items-center gap-3">
              {slide.image && <img src={slide.image} alt={slide.imageAlt || slide.caption || ''} className="max-h-64 w-auto rounded-lg object-contain" loading="lazy" />}
              <audio controls className="w-full max-w-md" src={slide.audioUrl} preload="none" />
            </div>
          ) : slide.image ? (
            <img src={slide.image} alt={slide.imageAlt || slide.caption || `Imagen ${safeIdx + 1}`} className="w-full h-auto max-h-[480px] object-contain mx-auto" loading="lazy" />
          ) : (
            <div className="p-8 text-center text-slate-500">Sin medio</div>
          )}
        </div>

        {(slide.caption || slide.text) && (
          <div className="mt-3 text-sm text-slate-700 dark:text-slate-200">
            {slide.caption && <p className="font-medium mb-1">{slide.caption}</p>}
            {slide.text && <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{slide.text}</p>}
          </div>
        )}

        {slides.length > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" aria-label="Anterior" onClick={() => go(safeIdx - 1)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(safeIdx - 1); } }} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <ChevronLeft className="w-4 h-4" /> Anterior
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">{safeIdx + 1} / {slides.length}</div>
            <button type="button" aria-label="Siguiente" onClick={() => go(safeIdx + 1)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(safeIdx + 1); } }} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              Siguiente <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
