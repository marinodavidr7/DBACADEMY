import React, { Suspense } from 'react';
import {
  ArrowLeft,
  Bot,
  GitBranch,
  Layers,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { MakeWorkflowSimulator } from './MakeWorkflowSimulator';
import { N8nWorkflowSimulator } from './N8nWorkflowSimulator';
import { ChatGptPlayground } from './ChatGptPlayground';
import { GeminiPlayground } from './GeminiPlayground';
import {
  AI_SIMULATOR_TOOLS,
  type AiModuleSimKey,
  type AiSimulatorToolId,
} from './types';

const AgentPromptLabSimulator = lazyWithRetry(() =>
  import('../AgentPromptLabSimulator').then((m) => ({ default: m.AgentPromptLabSimulator }))
);

const NoCodeWorkflowSimulator = lazyWithRetry(() =>
  import('../NoCodeWorkflowSimulator').then((m) => ({ default: m.NoCodeWorkflowSimulator }))
);

const AdvancedPromptStudioSimulator = lazyWithRetry(() =>
  import('../AdvancedPromptStudioSimulator').then((m) => ({ default: m.AdvancedPromptStudioSimulator }))
);

const RealWorldAgentSimulator = lazyWithRetry(() =>
  import('../RealWorldAgentSimulator').then((m) => ({ default: m.RealWorldAgentSimulator }))
);

const CapstoneAgentArchitectSimulator = lazyWithRetry(() =>
  import('../CapstoneAgentArchitectSimulator').then((m) => ({ default: m.CapstoneAgentArchitectSimulator }))
);

export interface UnifiedAiSimulatorWorkspaceProps {
  activeTool: AiSimulatorToolId;
  onSelectTool: (tool: AiSimulatorToolId) => void;
  moduleSimKey?: AiModuleSimKey | null;
  moduleSimLabel?: string | null;
  lessonTitle?: string;
  moduleTitle?: string;
  onInteract?: () => void;
  onBackToContent?: () => void;
  className?: string;
}

const TOOL_ICON_MAP: Record<AiSimulatorToolId, React.ComponentType<{ className?: string }>> = {
  'make-workflow': Workflow,
  'n8n-workflow': GitBranch,
  'chatgpt-playground': Bot,
  'gemini-playground': Sparkles,
  'module-lab': Layers,
};

const ToolLoadingSkeleton: React.FC = () => (
  <div
    className="h-[460px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse"
    aria-busy="true"
    aria-label="Cargando herramienta de simulación"
  />
);

export const UnifiedAiSimulatorWorkspace: React.FC<UnifiedAiSimulatorWorkspaceProps> = ({
  activeTool,
  onSelectTool,
  moduleSimKey,
  moduleSimLabel,
  lessonTitle,
  moduleTitle,
  onInteract,
  onBackToContent,
  className = '',
}) => {
  const activeMeta =
    AI_SIMULATOR_TOOLS.find((t) => t.id === activeTool) ?? AI_SIMULATOR_TOOLS[0];

  const renderModuleLab = () => {
    const simKey: AiModuleSimKey = moduleSimKey ?? 'prompt-lab';
    if (simKey === 'nocode-workflow') {
      return <NoCodeWorkflowSimulator onInteract={onInteract} />;
    }
    if (simKey === 'advanced-prompts') {
      return <AdvancedPromptStudioSimulator onInteract={onInteract} />;
    }
    if (simKey === 'real-world') {
      return <RealWorldAgentSimulator onInteract={onInteract} />;
    }
    if (simKey === 'capstone') {
      return <CapstoneAgentArchitectSimulator onInteract={onInteract} />;
    }
    return <AgentPromptLabSimulator onInteract={onInteract} />;
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Tool Navigation Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Herramienta de Simulación Sin Código
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              {moduleTitle ? `${moduleTitle}` : 'Suite práctica'}
              {lessonTitle ? ` · ${lessonTitle}` : ''}
            </p>
          </div>

          {onBackToContent && (
            <button
              type="button"
              onClick={onBackToContent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al contenido</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Selector de simuladores y playgrounds IA"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
        >
          {AI_SIMULATOR_TOOLS.map((tool) => {
            const Icon = TOOL_ICON_MAP[tool.id];
            const isSelected = activeTool === tool.id;
            const displayLabel =
              tool.id === 'module-lab' && moduleSimLabel ? moduleSimLabel : tool.label;
            return (
              <button
                key={tool.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectTool(tool.id)}
                className={`text-left rounded-xl border px-3 py-2.5 transition-colors flex items-start gap-2.5 min-h-[54px] ${
                  isSelected
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/35 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 hover:border-amber-400'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isSelected
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{displayLabel}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {tool.vendor}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300">{activeMeta.description}</p>
      </div>

      {/* Active Simulator Panel */}
      <Suspense fallback={<ToolLoadingSkeleton />}>
        {activeTool === 'make-workflow' && <MakeWorkflowSimulator onInteract={onInteract} />}
        {activeTool === 'n8n-workflow' && <N8nWorkflowSimulator onInteract={onInteract} />}
        {activeTool === 'chatgpt-playground' && <ChatGptPlayground onInteract={onInteract} />}
        {activeTool === 'gemini-playground' && <GeminiPlayground onInteract={onInteract} />}
        {activeTool === 'module-lab' && renderModuleLab()}
      </Suspense>
    </div>
  );
};
