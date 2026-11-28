import type { Course, CourseLesson } from '../../types';

export type AiSimulatorToolId =
  | 'module-lab'
  | 'make-workflow'
  | 'n8n-workflow'
  | 'chatgpt-playground'
  | 'gemini-playground';

export type PlayerWorkspaceMode = 'content' | 'simulator';

export type AiModuleSimKey =
  | 'prompt-lab'
  | 'nocode-workflow'
  | 'advanced-prompts'
  | 'real-world'
  | 'capstone';

export interface AiSimulatorToolMeta {
  id: AiSimulatorToolId;
  label: string;
  shortLabel: string;
  vendor: string;
  description: string;
}

export const AI_SIMULATOR_TOOLS: AiSimulatorToolMeta[] = [
  {
    id: 'make-workflow',
    label: 'Make (Escenarios)',
    shortLabel: 'Make',
    vendor: 'Automatización visual',
    description: 'Diseña escenarios por módulos, filtros, routers y parseo JSON paso a paso.',
  },
  {
    id: 'n8n-workflow',
    label: 'n8n (Nodos)',
    shortLabel: 'n8n',
    vendor: 'Flujos por nodos',
    description: 'Conecta triggers, nodos IF, cadenas IA y expresiones de mapeo JSON.',
  },
  {
    id: 'chatgpt-playground',
    label: 'ChatGPT Playground',
    shortLabel: 'ChatGPT',
    vendor: 'OpenAI / Custom GPT',
    description: 'Prueba System Prompts, restricciones negativas, Chain-of-Thought y salida JSON.',
  },
  {
    id: 'gemini-playground',
    label: 'Gemini Playground',
    shortLabel: 'Gemini',
    vendor: 'Google / Gems + Workspace',
    description: 'Configura Gems con contexto de Drive/Gmail/Sheets, Few-Shot y preguntas previas.',
  },
  {
    id: 'module-lab',
    label: 'Simulador del módulo',
    shortLabel: 'Módulo',
    vendor: 'Práctica guiada',
    description: 'Abre el laboratorio interactivo específico del módulo activo.',
  },
];

export interface CourseSimulatorProfile {
  kind: 'excel' | 'ai-nocode' | 'general';
  supportsUnifiedAiWorkspace: boolean;
  hasExcelLogicTag: boolean;
  defaultToolId: AiSimulatorToolId;
}

const AI_KEYWORD_REGEX =
  /\b(ia|inteligencia artificial|agentes?|make|n8n|chatgpt|gpt|gemini|prompt|automatizaci[oó]n)\b/i;

export function resolveCourseSimulatorProfile(
  course: Course | null | undefined,
  currentLesson?: Pick<CourseLesson, 'id' | 'title' | 'content' | 'tags'> | null,
  activeModuleId?: string | null
): CourseSimulatorProfile {
  if (!course) {
    return {
      kind: 'general',
      supportsUnifiedAiWorkspace: false,
      hasExcelLogicTag: false,
      defaultToolId: 'make-workflow',
    };
  }

  if (course.id === 'excel-basico-05') {
    return {
      kind: 'excel',
      supportsUnifiedAiWorkspace: false,
      hasExcelLogicTag: true,
      defaultToolId: 'make-workflow',
    };
  }

  const tags = [
    ...(course.tags ?? []),
    ...(course.technologies ?? []),
    ...(currentLesson?.tags ?? []),
  ].map((t) => String(t || '').trim().toLowerCase());

  const hasExcelLogicTag = tags.includes('requires-simulator');
  const hasExplicitAiTag = tags.includes('ai-simulators');
  const hasAiCourseId = course.id === 'agentes-ia-sin-codigo-01';
  const hasAiContentTokens = Boolean(
    currentLesson?.content &&
      /\[\[?simulador:(?:agente-prompt-lab|flujo-agentes-nocode|prompts-avanzados-ia|agentes-mundo-real|proyecto-final-ia)\]\]?/i.test(
        currentLesson.content
      )
  );

  const metaText = `${course.title} ${course.subtitle} ${course.category} ${(course.technologies ?? []).join(' ')}`;
  const matchesAiKeywords = AI_KEYWORD_REGEX.test(metaText);

  const supportsUnifiedAiWorkspace =
    hasAiCourseId || hasExplicitAiTag || hasAiContentTokens || matchesAiKeywords;

  let defaultToolId: AiSimulatorToolId = 'make-workflow';
  if (hasAiCourseId && activeModuleId) {
    if (activeModuleId === 'mod-ia-1') defaultToolId = 'module-lab';
    else if (activeModuleId === 'mod-ia-2') defaultToolId = 'make-workflow';
    else if (activeModuleId === 'mod-ia-3') defaultToolId = 'chatgpt-playground';
    else if (activeModuleId === 'mod-ia-4' || activeModuleId === 'mod-ia-5') {
      defaultToolId = 'module-lab';
    }
  } else if (currentLesson?.title) {
    const lt = currentLesson.title.toLowerCase();
    if (lt.includes('n8n')) defaultToolId = 'n8n-workflow';
    else if (lt.includes('gemini')) defaultToolId = 'gemini-playground';
    else if (lt.includes('chatgpt') || lt.includes('gpt') || lt.includes('prompt')) {
      defaultToolId = 'chatgpt-playground';
    } else if (lt.includes('make')) {
      defaultToolId = 'make-workflow';
    }
  }

  return {
    kind: supportsUnifiedAiWorkspace ? 'ai-nocode' : 'general',
    supportsUnifiedAiWorkspace,
    hasExcelLogicTag,
    defaultToolId,
  };
}
