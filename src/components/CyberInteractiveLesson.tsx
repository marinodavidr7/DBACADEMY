import React, { useMemo } from 'react';
import { InteractiveAccordion, type AccordionItem } from './InteractiveAccordion';
import { NarrativeCarousel, type NarrativeSlide } from './NarrativeCarousel';
import { FlipCardGroup, type FlipCardItem } from './FlipCard';
import { FormattedTheoryContent } from './FormattedTheoryContent';
import { normalizarUrlImagen } from '../utils/imageUtils';

interface Props {
  content: string;
  lessonId: string;
  storageKey: string;
}

interface ParsedSection {
  title: string;
  body: string;
  images: { alt: string; src: string }[];
}

function extractImages(md: string): { alt: string; src: string; raw: string }[] {
  const re = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  const out: { alt: string; src: string; raw: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const src = normalizarUrlImagen(m[2]);
    if (src) out.push({ alt: m[1] || '', src, raw: m[0] });
  }
  return out;
}

function stripImages(md: string): string {
  return md.replace(/!\[([^\]]*)\]\(([^)\s]+)\)\s*/g, '').trim();
}

function parseSections(content: string): { intro: string; sections: ParsedSection[]; trailingImages: { alt: string; src: string }[] } {
  const normalized = content.replace(/\r\n/g, '\n');
  // Split by ### headings (keep ## as top-level inside intro/sections rarely)
  const parts = normalized.split(/\n(?=###\s+)/g);
  let intro = '';
  const sections: ParsedSection[] = [];

  for (const part of parts) {
    const m = part.match(/^###\s+(.+)\n?([\s\S]*)$/);
    if (m) {
      const title = m[1].trim();
      const body = (m[2] || '').trim();
      sections.push({ title, body, images: extractImages(body).map(({ alt, src }) => ({ alt, src })) });
    } else {
      intro += (intro ? '\n\n' : '') + part.trim();
    }
  }

  // Collect trailing images from last section or intro for narrative
  let trailingImages: { alt: string; src: string }[] = [];
  if (sections.length > 0) {
    const last = sections[sections.length - 1];
    const lines = last.body.split('\n');
    // grab trailing image lines
    const trailing: { alt: string; src: string; raw: string }[] = [];
    let i = lines.length - 1;
    while (i >= 0) {
      const t = lines[i].trim();
      if (!t) { i--; continue; }
      const img = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (img) {
        const src = normalizarUrlImagen(img[2]);
        if (src) trailing.unshift({ alt: img[1] || '', src, raw: t });
        i--;
        continue;
      }
      break;
    }
    if (trailing.length >= 2) {
      trailingImages = trailing.map(({ alt, src }) => ({ alt, src }));
      const rawSet = new Set(trailing.map(t => t.raw));
      last.body = lines.filter(l => !rawSet.has(l.trim())).join('\n').trim();
      last.images = extractImages(last.body).map(({ alt, src }) => ({ alt, src }));
    }
  }

  return { intro, sections, trailingImages };
}

function renderMarkdownBody(md: string): React.ReactNode {
  // Render images inline as figures, rest via FormattedTheoryContent in chunks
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
      if (src) {
        nodes.push(
          <figure key={`img-${nodes.length}`} className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-900/50">
            <img src={src} alt={img[1] || 'Imagen'} loading="lazy" className="w-full h-auto max-h-[420px] object-contain mx-auto" />
            {img[1] && <figcaption className="px-3 py-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700">{img[1]}</figcaption>}
          </figure>
        );
      }
      continue;
    }
    // skip #### heading markers inside body - render as bold line
    const h4 = t.match(/^####\s+(.+)/);
    if (h4) {
      flush();
      nodes.push(<h4 key={`h4-${nodes.length}`} className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-1">{h4[1]}</h4>);
      continue;
    }
    buf.push(raw);
  }
  flush();
  return <div className="space-y-2">{nodes}</div>;
}

function buildFlipCards(sections: ParsedSection[]): FlipCardItem[] {
  const cards: FlipCardItem[] = [];
  for (const s of sections) {
    // MAL vs BIEN / comparison
    if (/mal\s*vs\s*bien|mito\s*vs/i.test(s.title + ' ' + s.body)) {
      const mal = s.body.match(/(?:MAL|Incorrecto|❌)[:\s-]*([^\n]+)/i);
      const bien = s.body.match(/(?:BIEN|Correcto|✅)[:\s-]*([^\n]+)/i);
      if (mal && bien) {
        cards.push({ id: `flip-${s.title}`, front: <span><strong>MAL</strong><br />{mal[1].trim()}</span>, back: <span><strong>BIEN</strong><br />{bien[1].trim()}</span>, frontLabel: 'MAL', backLabel: 'BIEN' });
      }
    }
    // Definition lists: - **Term:** definition  or - **Term** — definition
    const defLines = s.body.split('\n').map(l => l.trim()).filter(l => /^[-*]\s+\*\*[^*]+\*\*[:\s—–-]/.test(l));
    if (defLines.length >= 2 && defLines.length <= 8) {
      for (const dl of defLines.slice(0, 6)) {
        const dm = dl.match(/^[-*]\s+\*\*([^*]+)\*\*[:\s—–-]+(.+)/);
        if (dm) {
          cards.push({ id: `flip-${s.title}-${dm[1].slice(0,20)}`, front: <span className="font-semibold">{dm[1].trim()}</span>, back: <span>{dm[2].trim()}</span>, frontLabel: dm[1].trim(), backLabel: 'Definición' });
        }
      }
    }
  }
  return cards.slice(0, 9);
}

export const CyberInteractiveLesson: React.FC<Props> = ({ content, lessonId, storageKey }) => {
  const parsed = useMemo(() => parseSections(content), [content]);

  const accordionItems: AccordionItem[] = useMemo(() => parsed.sections.map((s, i) => ({
    id: `${lessonId}-s-${i}`,
    title: s.title,
    content: renderMarkdownBody(s.body),
  })), [parsed.sections, lessonId]);

  const narrativeSlides: NarrativeSlide[] = useMemo(() => parsed.trailingImages.map((img, i) => ({
    id: `${lessonId}-n-${i}`,
    image: img.src,
    imageAlt: img.alt,
    caption: img.alt,
  })), [parsed.trailingImages, lessonId]);

  const flipCards = useMemo(() => buildFlipCards(parsed.sections), [parsed.sections]);

  return (
    <div className="space-y-4">
      {parsed.intro.trim() && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5">
          {renderMarkdownBody(parsed.intro)}
        </div>
      )}

      {accordionItems.length > 0 && (
        <InteractiveAccordion
          items={accordionItems}
          storageKey={`${storageKey}__acc`}
          title="Contenido de la lección"
        />
      )}

      {flipCards.length > 0 && (
        <FlipCardGroup items={flipCards} storageKey={`${storageKey}__flip`} title="Comparación rápida" />
      )}

      {narrativeSlides.length > 0 && (
        <NarrativeCarousel
          slides={narrativeSlides}
          storageKey={`${storageKey}__narr`}
          title="Medios y narrativa"
        />
      )}
    </div>
  );
};
