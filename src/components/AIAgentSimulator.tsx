import React, { Suspense, useMemo } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const AgentPromptLabSimulator = lazyWithRetry(() =>
  import('./AgentPromptLabSimulator').then((m) => ({ default: m.AgentPromptLabSimulator }))
);

const NoCodeWorkflowSimulator = lazyWithRetry(() =>
  import('./NoCodeWorkflowSimulator').then((m) => ({ default: m.NoCodeWorkflowSimulator }))
);

export type AIAgentSimulatorMode = 'chat' | 'flow';

export interface AIAgentSimulatorProps {
  /** ID de lección actual; se usa para resolver el simulador por defecto. */
  lessonId?: string;
  /** ID de módulo actual (ej. mod-ia-1). */
  moduleId?: string;
  /** Fuerza un modo. Si se omite, se resuelve por módulo/lección. */
  mode?: AIAgentSimulatorMode;
  /** Callback de interacción para marcar progreso. */
  onInteract?: () => void;
  className?: string;
}

interface SimulatorResolution {
  mode: AIAgentSimulatorMode;
  label: string;
}

const MODULE_MODE_MAP: Record<string, AIAgentSimulatorMode> = {
  'mod-ia-1': 'chat',   // Fundamentos / anatomía de prompts y agentes (GPT/Gemini)
  'mod-ia-2': 'chat',   // Custom GPTs / Gems / carrera y vida
  'mod-ia-3': 'flow',   // Make / n8n flujos visuales
  'mod-ia-4': 'flow',   // Agentes de negocio / CRM / automatización
  'mod-ia-5': 'chat',   // Seguridad, costos, proyecto final (diseño/revisión)
};

const LESSON_MODE_MAP: Record<string, AIAgentSimulatorMode> = {
  'les-ia-1-2': 'chat',
  'les-ia-2-1': 'chat',
  'les-ia-2-2': 'chat',
  'les-ia-2-3': 'chat',
  'les-ia-3-1': 'flow',
  'les-ia-3-2': 'flow',
  'les-ia-3-3': 'flow',
  'les-ia-4-1': 'flow',
  'les-ia-4-2': 'flow',
  'les-ia-4-3': 'flow',
  'les-ia-5-1': 'chat',
  'les-ia-5-2': 'chat',
  'les-ia-5-3': 'chat',
};

function resolveSimulator(props: Pick<AIAgentSimulatorProps, 'lessonId' | 'moduleId' | 'mode'>): SimulatorResolution {
  if (props.mode) {
    return { mode: props.mode, label: props.mode === 'flow' ? 'Flujo Make/n8n' : 'Chat GPT/Gemini' };
  }
  const lessonId = props.lessonId ?? '';
  const moduleId = props.moduleId ?? '';
  const byLesson = LESSON_MODE_MAP[lessonId];
  if (byLesson) return { mode: byLesson, label: byLesson === 'flow' ? 'Flujo Make/n8n' : 'Chat GPT/Gemini' };
  const byModule = MODULE_MODE_MAP[moduleId];
  if (byModule) return { mode: byModule, label: byModule === 'flow' ? 'Flujo Make/n8n' : 'Chat GPT/Gemini' };
  // Fallback seguro: chat para contenido de agentes IA.
  return { mode: 'chat', label: 'Chat GPT/Gemini' };
}

function SimulatorFallback({ label }: { label: string }) {
  return (
    <div className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse flex items-center justify-center">
      <span className="text-sm text-slate-500 dark:text-slate-400">Cargando simulador: {label}…</span>
    </div>
  );
}

/**
 * Componente base para simuladores del curso "Agentes de IA a Tu Alcance".
 * Resuelve dinámicamente el tipo de simulador (chat GPT/Gemini o flujo Make/n8n)
 * según módulo/lección, o por `mode` explícito.
 */
export const AIAgentSimulator: React.FC<AIAgentSimulatorProps> = ({
  lessonId,
  moduleId,
  mode,
  onInteract,
  className,
}) => {
  const resolution = useMemo(() => resolveSimulator({ lessonId, moduleId, mode }), [lessonId, moduleId, mode]);

  return (
    <div className={className} data-ai-agent-simulator={resolution.mode} data-module-id={moduleId} data-lesson-id={lessonId}>
      <Suspense fallback={<SimulatorFallback label={resolution.label} />}>
        {resolution.mode === 'flow' ? (
          <NoCodeWorkflowSimulator onInteract={onInteract} />
        ) : (
          <AgentPromptLabSimulator onInteract={onInteract} />
        )}
      </Suspense>
    </div>
  );
};

export default AIAgentSimulator;
