import { normalizarUrlImagen } from './imageUtils';

export type CyberSectionKind = 'theory' | 'summary' | 'case' | 'alert' | 'comparison';

export interface ParsedCyberSection {
  title: string;
  body: string;
  kind: CyberSectionKind;
  images: { alt: string; src: string }[];
}

export interface ParsedCyberLesson {
  intro: string;
  sections: ParsedCyberSection[];
  trailingImages: { alt: string; src: string }[];
  readingMinutes: number;
}

export interface AutoFlipCardData {
  id: string;
  frontTitle: string;
  frontBody: string;
  backTitle: string;
  backBody: string;
  frontLabel: string;
  backLabel: string;
}

export function extractMarkdownImages(md: string): { alt: string; src: string; raw: string }[] {
  const re = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  const out: { alt: string; src: string; raw: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const src = normalizarUrlImagen(m[2]);
    if (src) out.push({ alt: m[1] || '', src, raw: m[0] });
  }
  return out;
}

export function classifySectionKind(title: string, body: string): CyberSectionKind {
  const t = title.toLowerCase();
  if (/mal\s*vs\s*bien|mito\s*vs|comparaci[oó]n/i.test(t)) return 'comparison';
  if (/resumen|para recordar|conclusi[oó]n|puntos clave|lo esencial|recuerda/i.test(t)) return 'summary';
  if (/caso|ejemplo|escenario|historia|en la pr[aá]ctica|en rd|rep[uú]blica dominicana/i.test(t)) return 'case';
  if (/alerta|peligro|cuidado|error|amenaza|riesgo|importante|advertencia/i.test(t)) return 'alert';
  if (/mal\s*vs\s*bien|mito\s*vs/i.test(body)) return 'comparison';
  return 'theory';
}

export function estimateReadingMinutes(content: string): number {
  const plain = content
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/[`#>*_\-|]/g, ' ')
    .trim();
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.round(words / 180));
}

export function parseCyberSections(content: string): ParsedCyberLesson {
  const normalized = content.replace(/\r\n/g, '\n');
  const parts = normalized.split(/\n(?=###\s+)/g);
  let intro = '';
  const sections: ParsedCyberSection[] = [];

  for (const part of parts) {
    const m = part.match(/^###\s+(.+)\n?([\s\S]*)$/);
    if (m) {
      const title = m[1].trim();
      const body = (m[2] || '').trim();
      sections.push({
        title,
        body,
        kind: classifySectionKind(title, body),
        images: extractMarkdownImages(body).map(({ alt, src }) => ({ alt, src })),
      });
    } else {
      intro += (intro ? '\n\n' : '') + part.trim();
    }
  }

  let trailingImages: { alt: string; src: string }[] = [];
  if (sections.length > 0) {
    const last = sections[sections.length - 1];
    const lines = last.body.split('\n');
    const trailing: { alt: string; src: string; raw: string }[] = [];
    let i = lines.length - 1;
    while (i >= 0) {
      const t = lines[i].trim();
      if (!t) {
        i--;
        continue;
      }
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
      const rawSet = new Set(trailing.map((t) => t.raw));
      last.body = lines
        .filter((l) => !rawSet.has(l.trim()))
        .join('\n')
        .trim();
      last.images = extractMarkdownImages(last.body).map(({ alt, src }) => ({ alt, src }));
    }
  }

  return {
    intro,
    sections,
    trailingImages,
    readingMinutes: estimateReadingMinutes(content),
  };
}

function stripMarkdownImagesAndLinks(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
}

function cleanCardText(text: string): string {
  return stripMarkdownImagesAndLinks(text)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildAutoFlipCards(sections: ParsedCyberSection[]): AutoFlipCardData[] {
  const cards: AutoFlipCardData[] = [];
  const seen = new Set<string>();

  for (const s of sections) {
    const cleanBody = stripMarkdownImagesAndLinks(s.body);

    if (/mal\s*vs\s*bien|mito\s*vs/i.test(s.title + ' ' + cleanBody)) {
      const mal = cleanBody.match(/(?:^|\n)\s*(?:[-*•>]\s*)?(?:\*\*)?(?:MAL|Incorrecto|❌)(?:\*\*)?\s*[:—–-]\s*([^\n]+)/i);
      const bien = cleanBody.match(/(?:^|\n)\s*(?:[-*•>]\s*)?(?:\*\*)?(?:BIEN|Correcto|✅)(?:\*\*)?\s*[:—–-]\s*([^\n]+)/i);
      if (mal && bien) {
        const malText = cleanCardText(mal[1]);
        const bienText = cleanCardText(bien[1]);
        const hasUrl = /https?:\/\//i.test(malText) || /https?:\/\//i.test(bienText);
        if (malText && bienText && !hasUrl && malText !== bienText) {
          const id = `flip-cmp-${s.title}`;
          if (!seen.has(id)) {
            seen.add(id);
            cards.push({
              id,
              frontTitle: 'MAL',
              frontBody: malText,
              backTitle: 'BIEN',
              backBody: bienText,
              frontLabel: 'MAL',
              backLabel: 'BIEN',
            });
          }
        }
      }
    }

    const defLines = cleanBody
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^[-*]\s+\*\*[^*]+\*\*[:\s—–-]+/.test(l));

    if (defLines.length >= 2 && defLines.length <= 8) {
      for (const dl of defLines.slice(0, 6)) {
        const dm = dl.match(/^[-*]\s+\*\*([^*]+)\*\*[:\s—–-]+(.+)/);
        if (dm) {
          const term = cleanCardText(dm[1]);
          const def = cleanCardText(dm[2]);
          if (!term || !def || /https?:\/\//i.test(term + def)) continue;
          const id = `flip-def-${s.title}-${term.slice(0, 24)}`;
          if (!seen.has(id)) {
            seen.add(id);
            cards.push({
              id,
              frontTitle: term,
              frontBody: '',
              backTitle: '',
              backBody: def,
              frontLabel: 'Término',
              backLabel: 'Definición',
            });
          }
        }
      }
    }
  }

  return cards.slice(0, 9);
}
