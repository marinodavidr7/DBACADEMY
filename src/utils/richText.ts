import DOMPurify from 'dompurify';
import { renderMarkdown } from './markdown';

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'blockquote', 'pre', 'code',
  'a', 'img',
  'span', 'div', 'section', 'article', 'header', 'footer',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'hr', 'sub', 'sup',
  'iframe',
];

const ALLOWED_ATTR = [
  'href', 'target', 'rel', 'src', 'alt', 'title', 'class', 'style',
  'width', 'height', 'loading', 'referrerpolicy', 'decoding',
  'colspan', 'rowspan', 'scope',
  'allow', 'allowfullscreen', 'frameborder', 'sandbox',
];

// Allow only safe inline style properties (colors, alignment, sizes, layout)
const ALLOWED_STYLE_PROPS = new Set([
  'color', 'background-color', 'background', 'text-align', 'font-size',
  'font-weight', 'font-style', 'font-family', 'text-decoration', 'text-decoration-line',
  'margin', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom',
  'padding', 'padding-left', 'padding-right', 'padding-top', 'padding-bottom',
  'line-height', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right',
  'border-radius', 'width', 'max-width', 'min-width', 'height', 'min-height', 'max-height',
  'display', 'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self',
  'gap', 'grid-template-columns', 'grid-column', 'grid-row',
  'overflow', 'overflow-x', 'overflow-y', 'object-fit', 'aspect-ratio', 'box-sizing',
  'list-style-type', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
]);

export function isSafeIframeSrc(src: string): boolean {
  const clean = (src || '').trim();
  return /^https:\/\//i.test(clean) || /^\/(?!\/)/.test(clean);
}

export function sanitizeStyle(style: string): string {
  return style
    .split(';')
    .map((decl) => decl.trim())
    .filter(Boolean)
    .map((decl) => {
      const idx = decl.indexOf(':');
      if (idx === -1) return null;
      const prop = decl.slice(0, idx).trim().toLowerCase();
      const val = decl.slice(idx + 1).trim();
      if (!ALLOWED_STYLE_PROPS.has(prop)) return null;
      // Block dangerous values
      if (/url\s*\(|expression\s*\(|javascript:|@import/i.test(val)) return null;
      return `${prop}: ${val}`;
    })
    .filter((d): d is string => Boolean(d))
    .join('; ');
}

let hooksInstalled = false;
function ensureHooks() {
  if (hooksInstalled || typeof window === 'undefined') return;
  hooksInstalled = true;
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName === 'style') {
      data.attrValue = sanitizeStyle(data.attrValue || '');
      if (!data.attrValue) data.forceKeepAttr = false;
    }
    if (data.attrName === 'target' && data.attrValue === '_blank') {
      // keep, rel handled below
    }
  });
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href) || href.startsWith('/') || href.startsWith('#') || href.startsWith('mailto:')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else {
        node.removeAttribute('href');
      }
    }
    if (node.tagName === 'IMG') {
      const src = node.getAttribute('src') || '';
      if (!/^https?:\/\//i.test(src) && !src.startsWith('/') && !/^data:image\//i.test(src)) {
        node.removeAttribute('src');
      }
      node.setAttribute('loading', 'lazy');
      node.setAttribute('decoding', 'async');
      node.setAttribute('referrerpolicy', 'no-referrer');
    }
    if (node.tagName === 'IFRAME') {
      const src = node.getAttribute('src') || '';
      if (!isSafeIframeSrc(src)) {
        node.remove();
        return;
      }
      node.setAttribute('loading', 'lazy');
      node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      // Allow fullscreen for simulators/videos but keep sandbox restrictive by default
      if (!node.getAttribute('sandbox')) {
        node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation');
      }
      if (!node.getAttribute('allow')) {
        node.setAttribute('allow', 'fullscreen; accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
      }
    }
  });
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') return html;
  ensureHooks();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}

/** Heuristic: content is HTML from WYSIWYG if it contains block/inline HTML tags. */
export function isHtmlContent(content: string): boolean {
  const t = (content || '').trim();
  if (!t) return false;
  // Quill/HTML typically starts with <p>, <h1-6>, <ul>, <ol>, <blockquote>, <div>, <pre>, <iframe>
  if (/^<(p|div|h[1-6]|ul|ol|blockquote|pre|table|hr|img|iframe)\b/i.test(t)) return true;
  // Or contains common HTML tags
  if (/<\/(p|div|h[1-6]|ul|ol|li|blockquote|pre|table|span|strong|em|a|br)>/i.test(t)) return true;
  if (/<iframe\b[\s\S]*<\/iframe>/i.test(t) && !/^(#{1,6}\s|[-*]\s|\d+\.\s)/m.test(t)) return true;
  return false;
}

export const COMPARISON_SIM_TOKEN = '[[simulador:operadores-comparacion]]';
export const SI_CHALLENGE_SIM_TOKEN = '[[simulador:desafio-si]]';
export const EXCEL_CHALLENGE_SIM_TOKEN = '[[simulador:retos-si]]';
export const AGENT_PROMPT_LAB_TOKEN = '[[simulador:agente-prompt-lab]]';
export const NOCODE_WORKFLOW_TOKEN = '[[simulador:flujo-agentes-nocode]]';
export const ADVANCED_PROMPTS_SIM_TOKEN = '[[simulador:prompts-avanzados-ia]]';
export const REAL_WORLD_AGENT_SIM_TOKEN = '[[simulador:agentes-mundo-real]]';
export const CAPSTONE_ARCHITECT_SIM_TOKEN = '[[simulador:proyecto-final-ia]]';
export const AI_AGENT_SIM_TOKEN = '[[simulador:ia-agente]]';

export function isComparisonSimulatorSource(value: string): boolean {
  const raw = value || '';
  return /simulador-de-operadores-de-comparacion|operadores-comparacion\.html|dba-sim-operadores-comparacion|\[\[?simulador:operadores-comparacion\]\]?/i.test(raw);
}

export function isSiChallengeSimulatorSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-desafio-si|\[\[?simulador:desafio-si\]\]?/i.test(raw);
}

export function isExcelChallengeSimulatorSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-retos-si|\[\[?simulador:(?:retos-si|excel-challenge)\]\]?/i.test(raw);
}

export function isAgentPromptLabSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-agente-prompt-lab|\[\[?simulador:agente-prompt-lab\]\]?/i.test(raw);
}

export function isNoCodeWorkflowSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-flujo-agentes-nocode|\[\[?simulador:flujo-agentes-nocode\]\]?/i.test(raw);
}

export function isAdvancedPromptsLabSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-prompts-avanzados-ia|\[\[?simulador:prompts-avanzados-ia\]\]?/i.test(raw);
}

export function isRealWorldAgentSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-agentes-mundo-real|\[\[?simulador:agentes-mundo-real\]\]?/i.test(raw);
}

export function isCapstoneArchitectSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-proyecto-final-ia|\[\[?simulador:proyecto-final-ia\]\]?/i.test(raw);
}

export type AIAgentSimMode = 'chat' | 'flow';

export function isAIAgentSimulatorSource(value: string): boolean {
  const raw = value || '';
  return /dba-sim-ia-agente|\[\[?simulador:ia-agente(?::(?:chat|flow))?\]\]?/i.test(raw);
}

export function getAIAgentSimulatorMode(value: string): AIAgentSimMode | undefined {
  const raw = value || '';
  const m = raw.match(/\[\[?simulador:ia-agente(?::(chat|flow))?\]\]?/i);
  if (!m) return undefined;
  const mode = m[1]?.toLowerCase();
  return mode === 'chat' || mode === 'flow' ? mode : undefined;
}

export function replaceSimulatorEmbedsWithPortals(sanitizedHtml: string): string {
  if (!sanitizedHtml) return '';
  const portalMarkup = '<div class="dba-sim-portal dba-sim-operadores-comparacion"></div>';
  const siPortalMarkup = '<div class="dba-sim-portal dba-sim-desafio-si"></div>';
  const excelChallengePortalMarkup = '<div class="dba-sim-portal dba-sim-retos-si"></div>';
  const agentLabPortalMarkup = '<div class="dba-sim-portal dba-sim-agente-prompt-lab"></div>';
  const workflowPortalMarkup = '<div class="dba-sim-portal dba-sim-flujo-agentes-nocode"></div>';
  const advancedPromptsPortalMarkup = '<div class="dba-sim-portal dba-sim-prompts-avanzados-ia"></div>';
  const realWorldPortalMarkup = '<div class="dba-sim-portal dba-sim-agentes-mundo-real"></div>';
  const capstonePortalMarkup = '<div class="dba-sim-portal dba-sim-proyecto-final-ia"></div>';
  const aiAgentPortalMarkup = '<div class="dba-sim-portal dba-sim-ia-agente"></div>';
  return sanitizedHtml
    // Wrapped iframe in embed block
    .replace(
      /<div\b[^>]*class=["'][^"']*dba-embed-block[^"']*["'][^>]*>\s*<iframe\b[^>]*src=["'][^"']*(?:simulador-de-operadores-de-comparacion|operadores-comparacion\.html)[^"']*["'][^>]*>\s*<\/iframe>\s*<\/div>/gi,
      portalMarkup
    )
    // Standalone iframe pointing to comparison simulator
    .replace(
      /<iframe\b[^>]*src=["'][^"']*(?:simulador-de-operadores-de-comparacion|operadores-comparacion\.html)[^"']*["'][^>]*>\s*<\/iframe>/gi,
      portalMarkup
    )
    // Paragraph-wrapped or raw simulator token
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:operadores-comparacion\]\]?\s*<\/p>/gi,
      portalMarkup
    )
    .replace(/\[\[?simulador:operadores-comparacion\]\]?/gi, portalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:desafio-si\]\]?\s*<\/p>/gi,
      siPortalMarkup
    )
    .replace(/\[\[?simulador:desafio-si\]\]?/gi, siPortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:(?:retos-si|excel-challenge)\]\]?\s*<\/p>/gi,
      excelChallengePortalMarkup
    )
    .replace(/\[\[?simulador:(?:retos-si|excel-challenge)\]\]?/gi, excelChallengePortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:agente-prompt-lab\]\]?\s*<\/p>/gi,
      agentLabPortalMarkup
    )
    .replace(/\[\[?simulador:agente-prompt-lab\]\]?/gi, agentLabPortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:flujo-agentes-nocode\]\]?\s*<\/p>/gi,
      workflowPortalMarkup
    )
    .replace(/\[\[?simulador:flujo-agentes-nocode\]\]?/gi, workflowPortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:prompts-avanzados-ia\]\]?\s*<\/p>/gi,
      advancedPromptsPortalMarkup
    )
    .replace(/\[\[?simulador:prompts-avanzados-ia\]\]?/gi, advancedPromptsPortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:agentes-mundo-real\]\]?\s*<\/p>/gi,
      realWorldPortalMarkup
    )
    .replace(/\[\[?simulador:agentes-mundo-real\]\]?/gi, realWorldPortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:proyecto-final-ia\]\]?\s*<\/p>/gi,
      capstonePortalMarkup
    )
    .replace(/\[\[?simulador:proyecto-final-ia\]\]?/gi, capstonePortalMarkup)
    .replace(
      /<p\b[^>]*>\s*\[\[?simulador:ia-agente(?::(?:chat|flow))?\]\]?\s*<\/p>/gi,
      aiAgentPortalMarkup
    )
    .replace(/\[\[?simulador:ia-agente(?::(?:chat|flow))?\]\]?/gi, aiAgentPortalMarkup);
}

/** Render lesson content: HTML is sanitized; legacy Markdown is converted then returned. */
export function renderLessonContent(content: string): string {
  const raw = content || '';
  if (!raw.trim()) return '';
  if (isHtmlContent(raw)) return sanitizeHtml(raw);
  return sanitizeHtml(renderMarkdown(raw));
}

/** Strip HTML to plain text (for previews/checks). */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') return html.replace(/<[^>]*>/g, ' ');
  const div = document.createElement('div');
  div.innerHTML = sanitizeHtml(html);
  return (div.textContent || div.innerText || '').replace(/\s+/g, ' ').trim();
}

export function hasMeaningfulContent(content: string): boolean {
  const raw = (content || '').trim();
  if (!raw) return false;
  if (
    isComparisonSimulatorSource(raw) ||
    isSiChallengeSimulatorSource(raw) ||
    isExcelChallengeSimulatorSource(raw) ||
    isAgentPromptLabSource(raw) ||
    isNoCodeWorkflowSource(raw) ||
    isAdvancedPromptsLabSource(raw) ||
    isRealWorldAgentSource(raw) ||
    isCapstoneArchitectSource(raw) ||
    isAIAgentSimulatorSource(raw)
  ) {
    return true;
  }
  if (isHtmlContent(raw)) return htmlToPlainText(raw).length > 0 || /<img\b/i.test(raw) || /<iframe\b/i.test(raw);
  return raw.length > 0;
}
