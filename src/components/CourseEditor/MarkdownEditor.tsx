import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  Code2,
  Eye,
  Image as ImageIcon,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  PencilLine,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  UploadCloud,
  Video,
  X,
} from 'lucide-react';
import { uploadCourseMaterial } from '../../services/storageService';
import { normalizarUrlImagen } from '../../utils/imageUtils';
import {
  ADVANCED_PROMPTS_SIM_TOKEN,
  COMPARISON_SIM_TOKEN,
  NOCODE_WORKFLOW_TOKEN,
  isComparisonSimulatorSource,
  isHtmlContent,
  isSafeIframeSrc,
  renderLessonContent,
  sanitizeHtml,
  sanitizeStyle,
} from '../../utils/richText';
import { renderMarkdown } from '../../utils/markdown';
import { RichLessonContent } from '../RichLessonContent';
import { Field } from './Field';

const IFRAME_ATTRIBUTES = [
  'title',
  'width',
  'height',
  'loading',
  'allow',
  'allowfullscreen',
  'sandbox',
  'referrerpolicy',
  'frameborder',
  'style',
] as const;

let customBlotsRegistered = false;
function ensureCustomQuillBlots(): void {
  if (customBlotsRegistered || typeof window === 'undefined') return;
  customBlotsRegistered = true;
  try {
    const QuillCtor = ReactQuill.Quill;
    // Size whitelist (Canva-like px sizes)
    const Size = QuillCtor.import('attributors/style/size') as any;
    if (Size) {
      Size.whitelist = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '40px', '48px'];
      QuillCtor.register(Size, true);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BaseImage = QuillCtor.import('formats/image') as any;
    if (BaseImage) {
      class SafeImageBlot extends BaseImage {
        static create(value: unknown) {
          const node = super.create(value) as HTMLImageElement;
          node.setAttribute('referrerpolicy', 'no-referrer');
          node.setAttribute('loading', 'lazy');
          return node;
        }

        static sanitize(url: string) {
          const trimmed = (url || '').trim();
          if (
            /^https?:\/\//i.test(trimmed) ||
            trimmed.startsWith('/') ||
            /^data:image\//i.test(trimmed)
          ) {
            return trimmed;
          }
          return '//:0';
        }
      }

      QuillCtor.register(SafeImageBlot, true);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BlockEmbed = QuillCtor.import('blots/block/embed') as any;
    if (BlockEmbed) {
      class SafeIframeBlot extends BlockEmbed {
        static blotName = 'embedIframe';
        static tagName = 'IFRAME';

        static create(value: unknown) {
          const node = super.create(value) as HTMLIFrameElement;
          const rawUrl = typeof value === 'string' ? value : '';
          const safeSrc = SafeIframeBlot.sanitize(rawUrl);
          if (safeSrc) {
            node.setAttribute('src', safeSrc);
          }
          node.setAttribute('loading', 'lazy');
          node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
          node.setAttribute('frameborder', '0');
          node.setAttribute('contenteditable', 'false');
          node.setAttribute('data-dba-embed', 'iframe');
          return node;
        }

        static sanitize(url: string) {
          const trimmed = (url || '').trim();
          return isSafeIframeSrc(trimmed) ? trimmed : '';
        }

        static value(domNode: HTMLElement) {
          const src = (domNode.getAttribute('src') || '').trim();
          return isSafeIframeSrc(src) ? src : null;
        }

        static formats(domNode: HTMLElement) {
          const formats: Record<string, string> = {};
          for (const attr of IFRAME_ATTRIBUTES) {
            if (attr === 'allowfullscreen') {
              if (domNode.hasAttribute('allowfullscreen')) {
                formats.allowfullscreen = domNode.getAttribute('allowfullscreen') || 'true';
              }
            } else if (domNode.hasAttribute(attr)) {
              const val = domNode.getAttribute(attr);
              if (val !== null && val !== '') {
                formats[attr] = attr === 'style' ? sanitizeStyle(val) : val;
              }
            }
          }
          return formats;
        }

        format(name: string, value: unknown) {
          if ((IFRAME_ATTRIBUTES as readonly string[]).includes(name)) {
            if (name === 'allowfullscreen') {
              if (value) {
                this.domNode.setAttribute('allowfullscreen', value === true || value === 'true' ? '' : String(value));
              } else {
                this.domNode.removeAttribute('allowfullscreen');
              }
            } else if (name === 'style') {
              const cleanStyle = typeof value === 'string' ? sanitizeStyle(value) : '';
              if (cleanStyle) {
                this.domNode.setAttribute('style', cleanStyle);
              } else {
                this.domNode.removeAttribute('style');
              }
            } else if (value) {
              this.domNode.setAttribute(name, String(value));
            } else {
              this.domNode.removeAttribute(name);
            }
          } else {
            super.format(name, value);
          }
        }
      }

      QuillCtor.register(SafeIframeBlot, true);
    }
  } catch (err) {
    console.warn('No se pudieron registrar los blots personalizados en Quill:', err);
  }
}

function verifyImageLoads(url: string, timeoutMs = 8000): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(true);
  if (url.startsWith('data:image/')) return Promise.resolve(true);
  return new Promise((resolve) => {
    const probe = new Image();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(true), timeoutMs);
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => finish(probe.naturalWidth > 0);
    probe.onerror = () => finish(false);
    probe.src = url;
  });
}

export type MarkdownTab = 'edit' | 'preview';

const DBA_DIAGRAM_PRESETS = [
  { label: 'Hoja de Excel (Partes)', alt: 'Infografía: Partes principales de una hoja de cálculo de Excel', url: '/assets/aistudio/Infograf_a__Partes_principales_de_la_hoja_de_Excel_8da439cd.webp' },
  { label: 'Concepto: Columnas', alt: 'Esquema técnico: Columnas en Excel (Eje Vertical A–XFD)', url: '/assets/images/excel_concepto_columnas_1795446880239.jpg' },
  { label: 'Concepto: Filas', alt: 'Esquema técnico: Filas en Excel (Eje Horizontal 1–1.048.576)', url: '/assets/images/excel_concepto_filas_1795446901853.jpg' },
  { label: 'Concepto: Celda Activa', alt: 'Esquema técnico: Celda Activa, Cuadro de Nombres y Coordenadas (C4)', url: '/assets/images/excel_concepto_celda_activa_1795446902202.jpg' },
  { label: 'Concepto: Rangos', alt: 'Esquema técnico: Rangos continuos en Excel (B2:D5)', url: '/assets/images/excel_concepto_rangos_1795446902863.jpg' },
  { label: 'Estructura Completa (Grid)', alt: 'Infografía unificada: Estructura completa de Columnas, Filas y Celda B3 en Excel', url: '/assets/images/excel_estructura_grid_completa_1795447779102.jpg' },
];

const THREE_CARDS_TEMPLATE_HTML = `<section class="dba-tpl-cards3" style="width:100%;max-width:100%;box-sizing:border-box;font-family:Inter,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <p class="dba-tpl-cards3__intro" style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">[TEXTO_INTRO: Breve párrafo introductorio que contextualiza las tres tarjetas.]</p>
  <div class="dba-tpl-cards3__grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:24px;width:100%;align-items:stretch;">
    <article class="dba-tpl-cards3__card" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;min-width:0;height:100%;min-height:100%;box-sizing:border-box;">
      <div>
        <div class="dba-tpl-cards3__media" style="width:100%;aspect-ratio:4/3;background:#f8fafc;padding:8px;border-bottom:1px solid #e2e8f0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          <img src="https://placehold.co/800x600/f8fafc/94a3b8?text=Imagen+1" alt="[ALT_1]" loading="lazy" style="width:100%;height:100%;object-fit:contain;display:block;margin:0;border-radius:0;" />
        </div>
        <div class="dba-tpl-cards3__body" style="padding:20px;display:flex;flex-direction:column;gap:8px;flex:1;">
          <p class="dba-tpl-cards3__category" style="margin:0;font-size:12px;font-weight:500;line-height:1.4;color:#0369a1;background:transparent;">[CATEGORIA_1]</p>
          <h3 class="dba-tpl-cards3__title" style="margin:0;font-size:16px;font-weight:700;line-height:1.35;color:#0f172a;">[TITULO_1]</h3>
          <p class="dba-tpl-cards3__desc" style="margin:0;font-size:13px;line-height:1.5;color:#475569;">[DESCRIPCION_1]</p>
        </div>
      </div>
      <div class="dba-tpl-cards3__footer" style="margin-top:auto;border-top:1px solid #e2e8f0;background:#f8fafc;padding:10px 14px;font-size:12px;line-height:1.4;color:#334155;"><strong style="color:#0f172a;font-weight:700;">[CLAVE_1]:</strong> [DATO_1]</div>
    </article>
    <article class="dba-tpl-cards3__card" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;min-width:0;height:100%;min-height:100%;box-sizing:border-box;">
      <div>
        <div class="dba-tpl-cards3__media" style="width:100%;aspect-ratio:4/3;background:#f8fafc;padding:8px;border-bottom:1px solid #e2e8f0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          <img src="https://placehold.co/800x600/f8fafc/94a3b8?text=Imagen+2" alt="[ALT_2]" loading="lazy" style="width:100%;height:100%;object-fit:contain;display:block;margin:0;border-radius:0;" />
        </div>
        <div class="dba-tpl-cards3__body" style="padding:20px;display:flex;flex-direction:column;gap:8px;flex:1;">
          <p class="dba-tpl-cards3__category" style="margin:0;font-size:12px;font-weight:500;line-height:1.4;color:#0369a1;background:transparent;">[CATEGORIA_2]</p>
          <h3 class="dba-tpl-cards3__title" style="margin:0;font-size:16px;font-weight:700;line-height:1.35;color:#0f172a;">[TITULO_2]</h3>
          <p class="dba-tpl-cards3__desc" style="margin:0;font-size:13px;line-height:1.5;color:#475569;">[DESCRIPCION_2]</p>
        </div>
      </div>
      <div class="dba-tpl-cards3__footer" style="margin-top:auto;border-top:1px solid #e2e8f0;background:#f8fafc;padding:10px 14px;font-size:12px;line-height:1.4;color:#334155;"><strong style="color:#0f172a;font-weight:700;">[CLAVE_2]:</strong> [DATO_2]</div>
    </article>
    <article class="dba-tpl-cards3__card" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;min-width:0;height:100%;min-height:100%;box-sizing:border-box;">
      <div>
        <div class="dba-tpl-cards3__media" style="width:100%;aspect-ratio:4/3;background:#f8fafc;padding:8px;border-bottom:1px solid #e2e8f0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;">
          <img src="https://placehold.co/800x600/f8fafc/94a3b8?text=Imagen+3" alt="[ALT_3]" loading="lazy" style="width:100%;height:100%;object-fit:contain;display:block;margin:0;border-radius:0;" />
        </div>
        <div class="dba-tpl-cards3__body" style="padding:20px;display:flex;flex-direction:column;gap:8px;flex:1;">
          <p class="dba-tpl-cards3__category" style="margin:0;font-size:12px;font-weight:500;line-height:1.4;color:#0369a1;background:transparent;">[CATEGORIA_3]</p>
          <h3 class="dba-tpl-cards3__title" style="margin:0;font-size:16px;font-weight:700;line-height:1.35;color:#0f172a;">[TITULO_3]</h3>
          <p class="dba-tpl-cards3__desc" style="margin:0;font-size:13px;line-height:1.5;color:#475569;">[DESCRIPCION_3]</p>
        </div>
      </div>
      <div class="dba-tpl-cards3__footer" style="margin-top:auto;border-top:1px solid #e2e8f0;background:#f8fafc;padding:10px 14px;font-size:12px;line-height:1.4;color:#334155;"><strong style="color:#0f172a;font-weight:700;">[CLAVE_3]:</strong> [DATO_3]</div>
    </article>
  </div>
</section>`;

interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  editLabel?: string;
  previewLabel?: string;
  previewEmpty?: string;
  boldLabel?: string;
  italicLabel?: string;
  listLabel?: string;
  codeLabel?: string;
  formulaLabel?: string;
  linkLabel?: string;
  courseId?: string;
  lessonId?: string;
  canEdit?: boolean;
  help?: string;
  error?: string;
  saveStatus?: 'idle' | 'saving' | 'saved' | 'unsaved' | 'error';
  lastSavedAt?: number | null;
}

export const MarkdownEditor: React.FC<MarkdownEditorProps> = memo(({
  id,
  label,
  value,
  onChange,
  placeholder,
  editLabel = 'Editar',
  previewLabel = 'Vista previa',
  previewEmpty = 'Sin contenido para previsualizar.',
  courseId = 'general',
  lessonId = 'lesson',
  canEdit = true,
  help,
  error,
  saveStatus,
  lastSavedAt,
}) => {
  const quillRef = useRef<ReactQuill | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<MarkdownTab>('preview');
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [showVideoPanel, setShowVideoPanel] = useState(false);
  const [showEmbedPanel, setShowEmbedPanel] = useState(false);
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [editingMediaKey, setEditingMediaKey] = useState<string | null>(null);
  const [editingMediaSrc, setEditingMediaSrc] = useState('');
  const [editingMediaAlt, setEditingMediaAlt] = useState('');
  const [imgUrl, setImgUrl] = useState('');
  const [imgAlt, setImgAlt] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [embedCode, setEmbedCode] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePanelError, setImagePanelError] = useState<string | null>(null);
  const [videoPanelError, setVideoPanelError] = useState<string | null>(null);
  const [embedPanelError, setEmbedPanelError] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<{ top: number; left: number; width: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const selectedMediaElRef = useRef<HTMLElement | null>(null);
  const quillWrapRef = useRef<HTMLDivElement | null>(null);
  const markdownTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const rawValue = value || '';
  const sourceIsMarkdown = !rawValue.trim() || !isHtmlContent(rawValue);

  const editorValue = useMemo(() => {
    const raw = value || '';
    if (!raw.trim()) return '';
    if (isHtmlContent(raw)) return raw;
    return sanitizeHtml(renderMarkdown(raw));
  }, [value]);

  const plainTextStats = useMemo(() => {
    if (typeof window === 'undefined') return { words: 0, chars: 0 };
    const raw = value || '';
    let text = '';
    if (sourceIsMarkdown) {
      text = raw.replace(/!\[[^\]]*\]\([^)]+\)/g, ' ').replace(/[#>*_`~\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    } else {
      const doc = new DOMParser().parseFromString(editorValue || '', 'text/html');
      text = (doc.body.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    }
    return { words: text ? text.split(/\s+/).filter(Boolean).length : 0, chars: text.length };
  }, [value, sourceIsMarkdown, editorValue]);

  const handleUndo = useCallback(() => {
    if (sourceIsMarkdown) {
      const ta = markdownTextareaRef.current;
      if (ta) { ta.focus(); document.execCommand('undo'); }
      return;
    }
    const quill = quillRef.current?.getEditor();
    (quill as any)?.history?.undo();
  }, [sourceIsMarkdown]);

  const handleRedo = useCallback(() => {
    if (sourceIsMarkdown) {
      const ta = markdownTextareaRef.current;
      if (ta) { ta.focus(); document.execCommand('redo'); }
      return;
    }
    const quill = quillRef.current?.getEditor();
    (quill as any)?.history?.redo();
  }, [sourceIsMarkdown]);

  const insertMarkdownAtCursor = useCallback((snippet: string) => {
    const ta = markdownTextareaRef.current;
    const current = value || '';
    if (!ta) {
      onChange((current ? current + '\n\n' : '') + snippet);
      return;
    }
    const start = ta.selectionStart ?? current.length;
    const end = ta.selectionEnd ?? current.length;
    const before = current.slice(0, start);
    const after = current.slice(end);
    const sepBefore = before && !before.endsWith('\n') ? '\n\n' : '';
    const sepAfter = after && !after.startsWith('\n') ? '\n' : '';
    const next = before + sepBefore + snippet + sepAfter + after;
    onChange(next);
    requestAnimationFrame(() => {
      const pos = (before + sepBefore + snippet).length;
      ta.focus();
      ta.setSelectionRange(pos, pos);
    });
  }, [onChange, value]);

  const handleInsertHr = useCallback(() => {
    if (sourceIsMarkdown) {
      insertMarkdownAtCursor('\n---\n');
      return;
    }
    const quill = quillRef.current?.getEditor();
    if (!quill) {
      onChange(sanitizeHtml((value || '') + '<hr><p><br></p>'));
      return;
    }
    const range = quill.getSelection(true);
    const index = range?.index ?? quill.getLength();
    quill.insertText(index, '\n', 'user');
    quill.clipboard.dangerouslyPasteHTML(index + 1, '<hr><p><br></p>', 'user');
    quill.setSelection(index + 3, 0, 'silent');
  }, [insertMarkdownAtCursor, onChange, sourceIsMarkdown, value]);

  ensureCustomQuillBlots();

  const insertHtmlAtCursor = useCallback((html: string) => {
    if (sourceIsMarkdown) {
      insertMarkdownAtCursor(html);
      return;
    }
    const quill = quillRef.current?.getEditor();
    if (!quill) {
      const next = value ? `${value}\n${html}` : html;
      onChange(sanitizeHtml(next));
      setTab('edit');
      return;
    }
    const range = quill.getSelection(false);
    const index = range?.index ?? Math.max(0, quill.getLength() - 1);
    const pasteDelta = quill.clipboard.convert({ html });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const DeltaCtor = ReactQuill.Quill.import('delta') as any;
    if (DeltaCtor && pasteDelta?.ops?.length) {
      const update = new DeltaCtor().retain(index).concat(pasteDelta).insert('\n');
      quill.updateContents(update, 'user');
      quill.setSelection(index + pasteDelta.length() + 1, 0, 'silent');
    } else {
      quill.clipboard.dangerouslyPasteHTML(index, html, 'user');
      quill.setSelection(index + 1, 0, 'silent');
    }
  }, [insertMarkdownAtCursor, onChange, sourceIsMarkdown, value]);

  const insertImage = useCallback((src: string, altText: string) => {
    const cleanSrc = normalizarUrlImagen(src) || src.trim();
    const isValid =
      /^https?:\/\//i.test(cleanSrc) ||
      cleanSrc.startsWith('/') ||
      /^data:image\//i.test(cleanSrc);
    if (!isValid) {
      setImagePanelError('La fuente de la imagen no es válida.');
      return;
    }
    const cleanAlt = (altText || 'Imagen de la lección').trim();

    if (sourceIsMarkdown) {
      insertMarkdownAtCursor(`![${cleanAlt}](${cleanSrc})`);
      setImgUrl('');
      setImgAlt('');
      setImagePanelError(null);
      setShowImagePanel(false);
      return;
    }

    const quill = quillRef.current?.getEditor();
    if (!quill) return;
    const range = quill.getSelection(true);
    const index = range?.index ?? Math.max(0, quill.getLength() - 1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const DeltaCtor = ReactQuill.Quill.import('delta') as any;
    if (DeltaCtor) {
      const update = new DeltaCtor()
        .retain(index)
        .insert({ image: cleanSrc }, { alt: cleanAlt })
        .insert('\n');
      quill.updateContents(update, 'user');
    } else {
      quill.insertEmbed(index, 'image', cleanSrc, 'user');
      quill.formatText(index, 1, 'alt', cleanAlt, 'user');
      quill.insertText(index + 1, '\n', 'user');
    }
    quill.setSelection(index + 2, 0, 'silent');
    setImgUrl('');
    setImgAlt('');
    setImagePanelError(null);
    setShowImagePanel(false);
  }, [insertMarkdownAtCursor, sourceIsMarkdown]);

  const handleUploadInlineImage = async (file: File | undefined) => {
    if (!file) return;
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const allowedExt = new Set(['png', 'jpg', 'jpeg', 'jfif', 'webp', 'gif', 'svg', 'avif', 'bmp']);
    const isImage = file.type.startsWith('image/') || allowedExt.has(ext);
    if (!isImage) {
      setImagePanelError('Selecciona un archivo de imagen válido (PNG, JPG, WebP o GIF).');
      return;
    }
    setImagePanelError(null);
    setUploadingImage(true);
    try {
      const material = await uploadCourseMaterial(courseId, lessonId, file);
      if (!material.url || (!material.url.startsWith('data:image/') && !/^https?:\/\//i.test(material.url) && !material.url.startsWith('/'))) {
        throw new Error('No se pudo generar una URL válida para la imagen.');
      }
      const caption = imgAlt.trim() || file.name.replace(/\.[^.]+$/, '') || 'Imagen de la lección';
      insertImage(material.url, caption);
    } catch (err) {
      console.error('Error al subir imagen en MarkdownEditor:', err);
      setImagePanelError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleInsertUrlImage = async () => {
    const raw = imgUrl.trim();
    if (!raw) return;
    // Allow pasting markdown image syntax or <img src="..."> accidentally
    const mdMatch = raw.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    const htmlMatch = raw.match(/src=["']([^"']+)["']/i);
    const extracted = mdMatch?.[2] || htmlMatch?.[1] || raw;
    const normalized = normalizarUrlImagen(extracted) || extracted.trim();
    const isValid = /^https?:\/\//i.test(normalized) || normalized.startsWith('/') || /^data:image\//i.test(normalized);
    if (!isValid) {
      setImagePanelError('Ingresa una URL válida (https://... o /assets/...).');
      return;
    }
    setImagePanelError(null);
    setUploadingImage(true);
    try {
      const ok = await verifyImageLoads(normalized);
      if (!ok) {
        setImagePanelError('No se pudo cargar la imagen desde esa URL. Verifica que el enlace sea público y apunte directamente a una imagen.');
        return;
      }
      insertImage(normalized, imgAlt.trim() || mdMatch?.[1] || 'Imagen de la lección');
    } finally {
      setUploadingImage(false);
    }
  };

  const getVideoEmbedSrc = (rawUrl: string): string | null => {
    try {
      const u = new URL(rawUrl);
      const host = u.hostname.replace(/^www\./, '').toLowerCase();
      const withParams = (base: string, params: Record<string, string>) => {
        const url = new URL(base);
        Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
        return url.toString();
      };
      if (host === 'youtu.be') {
        const id = u.pathname.split('/').filter(Boolean)[0];
        return id ? withParams(`https://www.youtube-nocookie.com/embed/${id}`, { rel: '0', modestbranding: '1', iv_load_policy: '3', playsinline: '1', controls: '1' }) : null;
      }
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
        const parts = u.pathname.split('/').filter(Boolean);
        const v = u.searchParams.get('v') || ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') ? parts[1] : null);
        return v ? withParams(`https://www.youtube-nocookie.com/embed/${v}`, { rel: '0', modestbranding: '1', iv_load_policy: '3', playsinline: '1', controls: '1' }) : null;
      }
      if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        const parts = u.pathname.split('/').filter(Boolean);
        const id = host === 'player.vimeo.com' ? parts[1] : parts[0];
        return id && /^\d+$/.test(id) ? withParams(`https://player.vimeo.com/video/${id}`, { dnt: '1', title: '0', byline: '0', portrait: '0' }) : null;
      }
      return null;
    } catch {
      return null;
    }
  };

  const handleInsertYoutubeUrl = () => {
    const trimmed = youtubeUrl.trim();
    if (!/^https?:\/\/\S+/i.test(trimmed)) {
      setVideoPanelError('Introduce una URL válida (ej. https://www.youtube.com/watch?v=...).');
      return;
    }
    const embedSrc = getVideoEmbedSrc(trimmed);
    const safeUrl = trimmed.replace(/"/g, '&quot;');
    const html = embedSrc
      ? `<div class="dba-embed-block dba-video-guard"><iframe src="${embedSrc}" width="100%" height="420" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="Video"></iframe><div class="dba-video-guard__overlay" aria-hidden="true"></div></div><p><br></p>`
      : `<p><a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${trimmed}</a></p><p><br></p>`;
    insertHtmlAtCursor(html);
    setYoutubeUrl('');
    setVideoPanelError(null);
    setShowVideoPanel(false);
  };

  const handleInsertNamedToken = useCallback((token: string) => {
    insertHtmlAtCursor(`<p>${token}</p><p><br></p>`);
    setEmbedCode('');
    setEmbedPanelError(null);
    setShowEmbedPanel(false);
  }, [insertHtmlAtCursor]);

  const handleInsertSimulatorToken = useCallback(() => {
    handleInsertNamedToken(COMPARISON_SIM_TOKEN);
  }, [handleInsertNamedToken]);

  const handleInsertThreeCardsTemplate = useCallback(() => {
    const sanitized = sanitizeHtml(THREE_CARDS_TEMPLATE_HTML);
    if (!sanitized.trim()) return;
    const next = value ? `${value}\n${sanitized}<p><br></p>` : `${sanitized}<p><br></p>`;
    onChange(sanitizeHtml(next));
    setEmbedCode('');
    setEmbedPanelError(null);
    setShowEmbedPanel(false);
    setTab('edit');
  }, [onChange, value]);

  const clearSelectedMedia = useCallback(() => {
    selectedMediaElRef.current = null;
    setSelectedMedia(null);
  }, []);

  const handleQuillWrapClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const wrap = quillWrapRef.current;
    if (!wrap) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-dba-media-delete]')) return;
    const deletable = target.closest('img, iframe, .dba-embed-block, .dba-video-guard') as HTMLElement | null;
    if (!deletable || !wrap.contains(deletable)) {
      clearSelectedMedia();
      return;
    }
    const wrapRect = wrap.getBoundingClientRect();
    const rect = deletable.getBoundingClientRect();
    selectedMediaElRef.current = deletable;
    setSelectedMedia({
      top: Math.max(8, rect.top - wrapRect.top + 8),
      left: Math.min(Math.max(8, rect.right - wrapRect.left - 44), Math.max(8, wrap.clientWidth - 44)),
      width: rect.width,
    });
  }, [clearSelectedMedia]);

  const handleDeleteSelectedMedia = useCallback(() => {
    const el = selectedMediaElRef.current;
    const quill = quillRef.current?.getEditor();
    if (!el) return;
    if (quill?.root.contains(el)) {
      const blot = (ReactQuill.Quill as any).find(el, true);
      if (blot && typeof blot.remove === 'function') {
        blot.remove();
      } else {
        el.remove();
      }
      quill.update('user');
      onChange(sanitizeHtml(quill.root.innerHTML));
    } else {
      el.remove();
      const current = quill?.root.innerHTML || value || '';
      onChange(sanitizeHtml(current));
    }
    clearSelectedMedia();
  }, [clearSelectedMedia, onChange, value]);

  const handleInsertLineAfterSelectedMedia = useCallback(() => {
    const el = selectedMediaElRef.current;
    const quill = quillRef.current?.getEditor();
    if (!el || !quill) return;
    try {
      const blot = (ReactQuill.Quill as any).find(el, true);
      const index = blot ? quill.getIndex(blot) + (blot.length ? blot.length() : 1) : quill.getLength() - 1;
      quill.insertText(index, '\n', 'user');
      quill.setSelection(index + 1, 0, 'silent');
      onChange(sanitizeHtml(quill.root.innerHTML));
    } catch {
      const next = `${quill.root.innerHTML}<p><br></p>`;
      onChange(sanitizeHtml(next));
    }
    clearSelectedMedia();
  }, [clearSelectedMedia, onChange]);

  useEffect(() => {
    if (tab !== 'edit') clearSelectedMedia();
  }, [tab, clearSelectedMedia]);

  useEffect(() => {
    if (tab !== 'edit') return;
    const root = quillWrapRef.current;
    if (!root) return;
    const titles: Record<string, string> = {
      '.ql-bold': 'Negrita (Ctrl+B)',
      '.ql-italic': 'Cursiva (Ctrl+I)',
      '.ql-underline': 'Subrayado (Ctrl+U)',
      '.ql-strike': 'Tachado',
      '.ql-blockquote': 'Cita',
      '.ql-code-block': 'Bloque de código',
      '.ql-link': 'Enlace',
      '.ql-clean': 'Limpiar formato',
      '.ql-list[value="ordered"]': 'Lista numerada',
      '.ql-list[value="bullet"]': 'Lista con viñetas',
      '.ql-indent[value="-1"]': 'Disminuir sangría',
      '.ql-indent[value="+1"]': 'Aumentar sangría',
      '.ql-color': 'Color de texto',
      '.ql-background': 'Color de resaltado',
      '.ql-align': 'Alineación',
      '.ql-header': 'Estilo de texto',
      '.ql-size': 'Tamaño de letra',
    };
    Object.entries(titles).forEach(([sel, title]) => {
      root.querySelectorAll(sel).forEach((el) => el.setAttribute('title', title));
    });
  }, [tab, value]);

  const handleInsertEmbedCode = () => {
    const trimmed = embedCode.trim();
    if (!trimmed) return;
    if (isComparisonSimulatorSource(trimmed)) {
      handleInsertSimulatorToken();
      return;
    }
    const htmlCandidate =
      isSafeIframeSrc(trimmed) && !/\s/.test(trimmed)
        ? `<iframe src="${trimmed.replace(/"/g, '&quot;')}" width="100%" height="560" loading="lazy" allowfullscreen></iframe>`
        : trimmed;
    const sanitized = sanitizeHtml(htmlCandidate);
    if (!sanitized.trim()) {
      setEmbedPanelError('El código no es válido o fue bloqueado por seguridad. Usa iframe/HTML con https.');
      return;
    }

    const quill = quillRef.current?.getEditor();
    if (!quill) {
      const combined = value ? `${value}\n${sanitized}<p><br></p>` : `${sanitized}<p><br></p>`;
      onChange(sanitizeHtml(combined));
      setEmbedCode('');
      setEmbedPanelError(null);
      setShowEmbedPanel(false);
      setTab('edit');
      return;
    }

    const pasteDelta = quill.clipboard.convert({ html: sanitized });
    if (!pasteDelta || !pasteDelta.ops || pasteDelta.length() === 0) {
      setEmbedPanelError('No se reconoció contenido HTML o iframe válido para insertar.');
      return;
    }

    const range = quill.getSelection(false);
    const index = range?.index ?? Math.max(0, quill.getLength() - 1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const DeltaCtor = ReactQuill.Quill.import('delta') as any;
    if (DeltaCtor) {
      const update = new DeltaCtor().retain(index).concat(pasteDelta).insert('\n');
      quill.updateContents(update, 'user');
      quill.setSelection(index + pasteDelta.length() + 1, 0, 'silent');
    } else {
      quill.clipboard.dangerouslyPasteHTML(index, `${sanitized}<p><br></p>`, 'user');
    }

    setEmbedCode('');
    setEmbedPanelError(null);
    setShowEmbedPanel(false);
  };

  type MediaItem = { key: string; kind: 'image' | 'video'; src: string; alt?: string; index: number };

  const mediaItems = useMemo<MediaItem[]>(() => {
    if (typeof window === 'undefined' || !value) return [];
    const doc = new DOMParser().parseFromString(value, 'text/html');
    const items: MediaItem[] = [];
    doc.querySelectorAll('img').forEach((img, i) => {
      const src = img.getAttribute('src') || '';
      if (!src) return;
      items.push({ key: `img-${i}-${src}`, kind: 'image', src, alt: img.getAttribute('alt') || '', index: i });
    });
    doc.querySelectorAll('iframe').forEach((iframe, i) => {
      const src = iframe.getAttribute('src') || '';
      if (!src) return;
      items.push({ key: `vid-${i}-${src}`, kind: 'video', src, index: i });
    });
    return items;
  }, [value]);

  const startEditMediaItem = useCallback((item: MediaItem) => {
    setEditingMediaKey(item.key);
    setEditingMediaSrc(item.src);
    setEditingMediaAlt(item.alt || '');
  }, []);

  const cancelEditMediaItem = useCallback(() => {
    setEditingMediaKey(null);
    setEditingMediaSrc('');
    setEditingMediaAlt('');
  }, []);

  const removeMediaItem = useCallback((item: MediaItem) => {
    if (typeof window === 'undefined') return;
    const doc = new DOMParser().parseFromString(value || '', 'text/html');
    const nodes = Array.from(doc.querySelectorAll(item.kind === 'image' ? 'img' : 'iframe'));
    const node = nodes[item.index];
    if (!node) return;
    const wrapper = node.closest('.dba-embed-block, .dba-video-guard');
    (wrapper || node).remove();
    onChange(sanitizeHtml(doc.body.innerHTML));
    clearSelectedMedia();
    if (editingMediaKey === item.key) cancelEditMediaItem();
  }, [cancelEditMediaItem, clearSelectedMedia, editingMediaKey, onChange, value]);

  const saveEditMediaItem = useCallback((item: MediaItem) => {
    if (typeof window === 'undefined') return;
    const trimmed = editingMediaSrc.trim();
    if (!trimmed) return;
    const doc = new DOMParser().parseFromString(value || '', 'text/html');
    const nodes = Array.from(doc.querySelectorAll(item.kind === 'image' ? 'img' : 'iframe'));
    const node = nodes[item.index] as HTMLElement | undefined;
    if (!node) return;
    if (item.kind === 'image') {
      node.setAttribute('src', trimmed);
      node.setAttribute('alt', editingMediaAlt.trim());
    } else {
      const embedSrc = getVideoEmbedSrc(trimmed) || trimmed;
      node.setAttribute('src', embedSrc);
    }
    onChange(sanitizeHtml(doc.body.innerHTML));
    cancelEditMediaItem();
  }, [cancelEditMediaItem, editingMediaAlt, editingMediaSrc, getVideoEmbedSrc, onChange, value]);

  const modules = useMemo(() => ({
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      [{ size: ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '40px', '48px', false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ color: [] }, { background: [] }],
      [{ align: [] }],
      [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
      ['blockquote', 'code-block'],
      ['link', 'clean'],
    ],
    history: { delay: 500, maxStack: 200, userOnly: true },
    clipboard: { matchVisual: false },
    keyboard: {
      bindings: {
        backspaceEmbed: {
          key: 'Backspace',
          handler(this: any, range: { index: number; length: number }) {
            const quill = this.quill;
            if (!quill || range.length > 0) return true;
            const [leaf] = quill.getLeaf(range.index);
            if (leaf && leaf.statics?.blotName === 'embedIframe') {
              quill.deleteText(range.index, 1, 'user');
              return false;
            }
            if (range.index > 0) {
              const [prev] = quill.getLeaf(range.index - 1);
              if (prev && prev.statics?.blotName === 'embedIframe') {
                quill.deleteText(range.index - 1, 1, 'user');
                return false;
              }
            }
            return true;
          },
        },
        deleteEmbed: {
          key: 'Delete',
          handler(this: any, range: { index: number; length: number }) {
            const quill = this.quill;
            if (!quill || range.length > 0) return true;
            const [leaf] = quill.getLeaf(range.index);
            if (leaf && leaf.statics?.blotName === 'embedIframe') {
              quill.deleteText(range.index, 1, 'user');
              return false;
            }
            return true;
          },
        },
        enterAfterEmbed: {
          key: 'Enter',
          handler(this: any, range: { index: number; length: number }) {
            const quill = this.quill;
            if (!quill || range.length > 0) return true;
            const [leaf] = quill.getLeaf(range.index);
            const blotName = leaf?.statics?.blotName;
            if (blotName === 'embedIframe') {
              quill.insertText(range.index + 1, '\n', 'user');
              quill.setSelection(range.index + 2, 0, 'silent');
              return false;
            }
            if (range.index > 0) {
              const [prev] = quill.getLeaf(range.index - 1);
              if (prev?.statics?.blotName === 'embedIframe') {
                quill.insertText(range.index, '\n', 'user');
                quill.setSelection(range.index + 1, 0, 'silent');
                return false;
              }
            }
            return true;
          },
        },
      },
    },
  }), []);

  const formats = useMemo(() => [
    'header', 'size',
    'bold', 'italic', 'underline', 'strike',
    'color', 'background',
    'align',
    'list', 'indent',
    'blockquote', 'code-block',
    'link', 'image', 'embedIframe',
  ], []);

  const previewHtml = useMemo(() => {
    if (tab !== 'preview' && !(tab === 'edit' && sourceIsMarkdown)) return '';
    return renderLessonContent(value);
  }, [tab, value, sourceIsMarkdown]);

  return (
    <Field label={label} help={help} error={error}>
      <div className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 ${isFullscreen ? 'fixed inset-4 z-[120] shadow-2xl flex flex-col overflow-hidden' : 'overflow-hidden'}`}>
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={handleUndo} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Deshacer (Ctrl+Z)" aria-label="Deshacer"><Undo2 className="h-4 w-4" /></button>
            <button type="button" onClick={handleRedo} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Rehacer (Ctrl+Y)" aria-label="Rehacer"><Redo2 className="h-4 w-4" /></button>
            <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
            <button
              type="button"
              aria-expanded={showImagePanel}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${showImagePanel ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="Insertar imagen"
              onClick={() => { setShowVideoPanel(false); setShowEmbedPanel(false); setShowMediaPanel(false); setShowImagePanel((p) => !p); }}
            >
              <ImageIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Imagen</span>
            </button>
            <button
              type="button"
              aria-expanded={showVideoPanel}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${showVideoPanel ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="Insertar enlace de video"
              onClick={() => { setShowImagePanel(false); setShowEmbedPanel(false); setShowMediaPanel(false); setShowVideoPanel((p) => !p); }}
            >
              <Video className="h-4 w-4 text-red-500" />
              <span className="hidden sm:inline">Video</span>
            </button>
            <button
              type="button"
              aria-expanded={showEmbedPanel}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${showEmbedPanel ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="Insertar código HTML/Embed (iframe, simulador 3D, etc.)"
              onClick={() => { setShowImagePanel(false); setShowVideoPanel(false); setShowMediaPanel(false); setShowEmbedPanel((p) => !p); }}
            >
              <Code2 className="h-4 w-4" />
              <span className="hidden sm:inline">Embed</span>
            </button>
            <button
              type="button"
              aria-expanded={showMediaPanel}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${showMediaPanel ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="Ver imágenes y videos insertados"
              onClick={() => { setShowImagePanel(false); setShowVideoPanel(false); setShowEmbedPanel(false); setShowMediaPanel((p) => !p); }}
            >
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">Medios ({mediaItems.length})</span>
            </button>
            <button type="button" onClick={handleInsertHr} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title="Insertar línea separadora">
              <Minus className="h-4 w-4" />
              <span className="hidden sm:inline">Línea</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setTab('edit')}
                aria-pressed={tab === 'edit'}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'edit' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                {editLabel}
              </button>
              <button
                type="button"
                onClick={() => setTab('preview')}
                aria-pressed={tab === 'preview'}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium ${tab === 'preview' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
              >
                <Eye className="h-3.5 w-3.5" />
                {previewLabel}
              </button>
            </div>
            <button type="button" onClick={() => setIsFullscreen((v) => !v)} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}>
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {showVideoPanel && (
          <div className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Video className="h-3.5 w-3.5 text-red-500" />
                <span>Insertar enlace de video en el contenido</span>
              </div>
              <button type="button" onClick={() => setShowVideoPanel(false)} aria-label="Cerrar panel de video" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"><X className="h-3.5 w-3.5" /></button>
            </div>
            {videoPanelError && <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">{videoPanelError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-center">
              <input type="url" value={youtubeUrl} onChange={(e) => { setYoutubeUrl(e.target.value); if (videoPanelError) setVideoPanelError(null); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleInsertYoutubeUrl(); } }} placeholder="https://www.youtube.com/watch?v=..." className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-base sm:text-xs text-slate-800 dark:text-slate-100" />
              <button type="button" disabled={!youtubeUrl.trim()} onClick={handleInsertYoutubeUrl} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"><Plus className="h-3.5 w-3.5" /><span>Insertar</span></button>
              <button type="button" onClick={() => setShowVideoPanel(false)} className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors whitespace-nowrap">Cancelar</button>
            </div>
          </div>
        )}

        {showEmbedPanel && (
          <div className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Code2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>Insertar código HTML / Embed (iframe, simulador 3D, etc.)</span>
              </div>
              <button type="button" onClick={() => setShowEmbedPanel(false)} aria-label="Cerrar panel embed" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"><X className="h-3.5 w-3.5" /></button>
            </div>
            {embedPanelError && <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">{embedPanelError}</p>}
            <textarea
              value={embedCode}
              onChange={(e) => { setEmbedCode(e.target.value); if (embedPanelError) setEmbedPanelError(null); }}
              placeholder={'Pega aquí el código embed. Ejemplo:\n<iframe src="https://..." width="100%" height="480" allowfullscreen></iframe>'}
              rows={5}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={!embedCode.trim()} onClick={handleInsertEmbedCode} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition-colors"><Plus className="h-3.5 w-3.5" /><span>Insertar embed</span></button>
              <button type="button" onClick={handleInsertThreeCardsTemplate} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-200 transition-colors"><Plus className="h-3.5 w-3.5" /><span>Plantilla: 3 tarjetas</span></button>
              <button type="button" onClick={() => handleInsertNamedToken(NOCODE_WORKFLOW_TOKEN)} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 transition-colors"><Plus className="h-3.5 w-3.5" /><span>Simulador: Make / n8n</span></button>
              <button type="button" onClick={() => handleInsertNamedToken(ADVANCED_PROMPTS_SIM_TOKEN)} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 transition-colors"><Plus className="h-3.5 w-3.5" /><span>Playground: ChatGPT / Gemini</span></button>
              <button type="button" onClick={handleInsertSimulatorToken} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors"><Plus className="h-3.5 w-3.5" /><span>Simulador: Comparación (Excel)</span></button>
              <button type="button" onClick={() => setShowEmbedPanel(false)} className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors">Cancelar</button>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Solo HTTPS. Scripts bloqueados por seguridad.</span>
            </div>
          </div>
        )}

        {showMediaPanel && (
          <div className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <List className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                <span>Imágenes y videos insertados ({mediaItems.length})</span>
              </div>
              <button type="button" onClick={() => setShowMediaPanel(false)} aria-label="Cerrar panel de medios" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"><X className="h-3.5 w-3.5" /></button>
            </div>
            {mediaItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No hay imágenes ni videos/embeds en esta lección.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-auto pr-1">
                {mediaItems.map((item) => {
                  const isEditing = editingMediaKey === item.key;
                  return (
                  <div key={item.key} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        {item.kind === 'image' ? (
                          <img src={item.src} alt={item.alt || 'Imagen'} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <Video className="h-5 w-5 text-red-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{item.kind === 'image' ? 'Imagen' : 'Video/Embed'}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={item.src}>{item.alt || item.src}</p>
                      </div>
                      {!isEditing && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => startEditMediaItem(item)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><PencilLine className="h-3.5 w-3.5" /><span>Editar</span></button>
                          <button type="button" onClick={() => removeMediaItem(item)} className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 dark:border-red-900/60 px-2 text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /><span>Eliminar</span></button>
                        </div>
                      )}
                    </div>
                    {isEditing && (
                      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] items-end border-t border-slate-200 dark:border-slate-700 pt-2">
                        <div className="grid gap-2">
                          <input type="text" value={editingMediaSrc} onChange={(e) => setEditingMediaSrc(e.target.value)} placeholder={item.kind === 'image' ? 'URL de imagen' : 'URL de video/embed'} className="min-h-[36px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100" />
                          {item.kind === 'image' && <input type="text" value={editingMediaAlt} onChange={(e) => setEditingMediaAlt(e.target.value)} placeholder="Texto alternativo (alt)" className="min-h-[36px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100" />}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => saveEditMediaItem(item)} className="inline-flex h-8 items-center rounded-md bg-blue-600 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-700">Guardar</button>
                          <button type="button" onClick={cancelEditMediaItem} className="inline-flex h-8 items-center rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">Cancelar</button>
                        </div>
                      </div>
                    )}
                  </div>
                );})}
              </div>
            )}
          </div>
        )}

        {showImagePanel && (
          <div className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <ImageIcon className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                <span>Insertar imagen en el contenido</span>
              </div>
              <button type="button" onClick={() => setShowImagePanel(false)} aria-label="Cerrar panel de imagen" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"><X className="h-3.5 w-3.5" /></button>
            </div>
            {imagePanelError && <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">{imagePanelError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-center">
              <input type="text" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleInsertUrlImage(); } }} placeholder="URL de imagen (https://... o Google Drive)" className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-base sm:text-xs text-slate-800 dark:text-slate-100" />
              <input type="text" value={imgAlt} onChange={(e) => setImgAlt(e.target.value)} placeholder="Descripción (alt)" className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-base sm:text-xs text-slate-800 dark:text-slate-100" />
              <button type="button" disabled={!imgUrl.trim() || uploadingImage} onClick={() => void handleInsertUrlImage()} className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"><Plus className="h-3.5 w-3.5" /><span>Vincular</span></button>
              {canEdit && (
                <>
                  <input ref={imageFileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void handleUploadInlineImage(e.target.files?.[0]); e.target.value = ''; }} />
                  <button type="button" disabled={uploadingImage} onClick={() => imageFileInputRef.current?.click()} className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap">
                    {uploadingImage ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <UploadCloud className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />}
                    <span>{uploadingImage ? 'Subiendo...' : 'Subir archivo'}</span>
                  </button>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">Biblioteca rápida:</span>
              {DBA_DIAGRAM_PRESETS.map((preset) => (
                <button key={preset.url} type="button" onClick={() => insertImage(preset.url, preset.alt)} className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-cyan-300 transition-colors">
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'edit' ? (
          sourceIsMarkdown ? (
            <div className={`grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-700 ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
              <div className={`flex flex-col min-h-[260px] ${isFullscreen ? 'min-h-0' : ''}`}>
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40">
                  Markdown (fuente) — se guarda tal cual
                </div>
                <textarea
                  ref={markdownTextareaRef}
                  id={id}
                  value={rawValue}
                  onChange={(e) => onChange(e.target.value)}
                  placeholder={placeholder}
                  readOnly={!canEdit}
                  spellCheck={false}
                  className={`w-full flex-1 min-h-[260px] ${isFullscreen ? 'min-h-0' : ''} resize-y p-4 text-[14px] leading-6 font-mono text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500/30`}
                />
              </div>
              <div className={`flex flex-col min-h-[260px] ${isFullscreen ? 'min-h-0 overflow-hidden' : ''}`}>
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40">
                  Vista previa en vivo
                </div>
                <div className={`px-4 py-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200 overflow-auto ${isFullscreen ? 'flex-1 min-h-0' : 'min-h-[260px] max-h-[70vh]'}`}>
                  {previewHtml ? (
                    <RichLessonContent content={value} className="prose-sm dba-rich-content" />
                  ) : (
                    <p className="text-slate-400 dark:text-slate-500">{previewEmpty}</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              ref={quillWrapRef}
              className={`dba-quill-wrap relative ${isFullscreen ? 'flex-1 overflow-auto' : ''}`}
              onClick={handleQuillWrapClick}
              onKeyDown={() => { if (selectedMedia) clearSelectedMedia(); }}
            >
              <ReactQuill
                ref={quillRef}
                id={id}
                theme="snow"
                value={editorValue}
                onChange={(content) => {
                  const isEmpty = content === '<p><br></p>' || content === '<p></p>' || !content;
                  onChange(isEmpty ? '' : sanitizeHtml(content));
                  if (selectedMediaElRef.current && !quillRef.current?.getEditor().root.contains(selectedMediaElRef.current)) {
                    clearSelectedMedia();
                  }
                }}
                modules={modules}
                formats={formats}
                placeholder={placeholder}
                readOnly={!canEdit}
              />
              {selectedMedia && canEdit && (
                <div
                  data-dba-media-delete="true"
                  className="absolute z-20 flex items-center gap-1"
                  style={{ top: selectedMedia.top, left: Math.max(8, selectedMedia.left - 110) }}
                >
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleInsertLineAfterSelectedMedia(); }}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-slate-700"
                    title="Insertar línea debajo"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Línea</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeleteSelectedMedia(); }}
                    className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-red-700"
                    title="Eliminar elemento seleccionado"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className={`px-4 py-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200 min-h-[180px] ${isFullscreen ? 'flex-1 overflow-auto' : ''}`}>
            {previewHtml ? (
              <RichLessonContent content={value} className="prose-sm dba-rich-content" />
            ) : (
              <p className="text-slate-400 dark:text-slate-500">{previewEmpty}</p>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/60">
          <span>
            {saveStatus === 'saving' ? 'Guardando...' :
             saveStatus === 'saved' ? `Guardado${lastSavedAt ? ` hace ${Math.max(0, Math.floor((Date.now() - lastSavedAt) / 1000))} s` : ''}` :
             saveStatus === 'unsaved' ? 'Cambios sin guardar' :
             saveStatus === 'error' ? 'Error al guardar' : ''}
          </span>
          <span>{plainTextStats.words} palabras · {plainTextStats.chars} caracteres</span>
        </div>
      </div>
    </Field>
  );
});
