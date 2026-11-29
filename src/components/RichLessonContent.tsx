import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderLessonContent, replaceSimulatorEmbedsWithPortals } from '../utils/richText';
import { LogicOperatorSimulator } from './LogicOperatorSimulator';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const IfChallengeSimulator3D = lazyWithRetry(() =>
  import('./IfChallengeSimulator3D').then((m) => ({ default: m.IfChallengeSimulator3D }))
);

const ExcelChallengeSimulator = lazyWithRetry(() =>
  import('./ExcelChallengeSimulator').then((m) => ({ default: m.ExcelChallengeSimulator }))
);

const AgentPromptLabSimulator = lazyWithRetry(() =>
  import('./AgentPromptLabSimulator').then((m) => ({ default: m.AgentPromptLabSimulator }))
);

const NoCodeWorkflowSimulator = lazyWithRetry(() =>
  import('./NoCodeWorkflowSimulator').then((m) => ({ default: m.NoCodeWorkflowSimulator }))
);

const AdvancedPromptStudioSimulator = lazyWithRetry(() =>
  import('./AdvancedPromptStudioSimulator').then((m) => ({ default: m.AdvancedPromptStudioSimulator }))
);

const RealWorldAgentSimulator = lazyWithRetry(() =>
  import('./RealWorldAgentSimulator').then((m) => ({ default: m.RealWorldAgentSimulator }))
);

const CapstoneAgentArchitectSimulator = lazyWithRetry(() =>
  import('./CapstoneAgentArchitectSimulator').then((m) => ({ default: m.CapstoneAgentArchitectSimulator }))
);

const AIAgentSimulator = lazyWithRetry(() =>
  import('./AIAgentSimulator').then((m) => ({ default: m.AIAgentSimulator }))
);

interface RichLessonContentProps {
  content: string;
  className?: string;
  onInteract?: () => void;
  lessonId?: string;
  moduleId?: string;
}

/**
 * Renders sanitized lesson HTML and upgrades simulator embeds/tokens
 * into live React portals (no iframe).
 */
export const RichLessonContent: React.FC<RichLessonContentProps> = ({
  content,
  className = '',
  onInteract,
  lessonId,
  moduleId,
}) => {
  const htmlHostRef = useRef<HTMLDivElement | null>(null);
  const [portalTargets, setPortalTargets] = useState<HTMLElement[]>([]);
  const [siChallengeTargets, setSiChallengeTargets] = useState<HTMLElement[]>([]);
  const [excelChallengeTargets, setExcelChallengeTargets] = useState<HTMLElement[]>([]);
  const [agentLabTargets, setAgentLabTargets] = useState<HTMLElement[]>([]);
  const [workflowTargets, setWorkflowTargets] = useState<HTMLElement[]>([]);
  const [advancedPromptsTargets, setAdvancedPromptsTargets] = useState<HTMLElement[]>([]);
  const [realWorldTargets, setRealWorldTargets] = useState<HTMLElement[]>([]);
  const [capstoneTargets, setCapstoneTargets] = useState<HTMLElement[]>([]);
  const [aiAgentTargets, setAiAgentTargets] = useState<HTMLElement[]>([]);

  const processedHtml = useMemo(() => {
    const rendered = renderLessonContent(content);
    return replaceSimulatorEmbedsWithPortals(rendered);
  }, [content]);

  useLayoutEffect(() => {
    const host = htmlHostRef.current;
    if (!host) {
      setPortalTargets([]);
      setSiChallengeTargets([]);
      setExcelChallengeTargets([]);
      setAgentLabTargets([]);
      setWorkflowTargets([]);
      setAdvancedPromptsTargets([]);
      setRealWorldTargets([]);
      setCapstoneTargets([]);
      setAiAgentTargets([]);
      return;
    }
    host.innerHTML = processedHtml;
    setPortalTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-operadores-comparacion'))
    );
    setSiChallengeTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-desafio-si'))
    );
    setExcelChallengeTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-retos-si'))
    );
    setAgentLabTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-agente-prompt-lab'))
    );
    setWorkflowTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-flujo-agentes-nocode'))
    );
    setAdvancedPromptsTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-prompts-avanzados-ia'))
    );
    setRealWorldTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-agentes-mundo-real'))
    );
    setCapstoneTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-proyecto-final-ia'))
    );
    setAiAgentTargets(
      Array.from(host.querySelectorAll<HTMLElement>('.dba-sim-ia-agente'))
    );

    return () => {
      setPortalTargets([]);
      setSiChallengeTargets([]);
      setExcelChallengeTargets([]);
      setAgentLabTargets([]);
      setWorkflowTargets([]);
      setAdvancedPromptsTargets([]);
      setRealWorldTargets([]);
      setCapstoneTargets([]);
      setAiAgentTargets([]);
      if (htmlHostRef.current) {
        htmlHostRef.current.innerHTML = '';
      }
    };
  }, [processedHtml]);

  const fallbackBox = (
    <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
  );

  return (
    <>
      <div ref={htmlHostRef} className={className} />
      {portalTargets.map((target, idx) =>
        createPortal(
          <LogicOperatorSimulator
            key={`op-comp-portal-${idx}`}
            onInteract={onInteract}
          />,
          target
        )
      )}
      {siChallengeTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`si-challenge-portal-${idx}`} fallback={fallbackBox}>
            <IfChallengeSimulator3D onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {excelChallengeTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`excel-challenge-portal-${idx}`} fallback={fallbackBox}>
            <ExcelChallengeSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {agentLabTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`agent-lab-portal-${idx}`} fallback={fallbackBox}>
            <AgentPromptLabSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {workflowTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`workflow-portal-${idx}`} fallback={fallbackBox}>
            <NoCodeWorkflowSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {advancedPromptsTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`advanced-prompts-portal-${idx}`} fallback={fallbackBox}>
            <AdvancedPromptStudioSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {realWorldTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`real-world-portal-${idx}`} fallback={fallbackBox}>
            <RealWorldAgentSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {capstoneTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`capstone-portal-${idx}`} fallback={fallbackBox}>
            <CapstoneAgentArchitectSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {aiAgentTargets.map((target, idx) =>
        createPortal(
          <React.Suspense key={`ai-agent-portal-${idx}`} fallback={fallbackBox}>
            <AIAgentSimulator lessonId={lessonId} moduleId={moduleId} onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
    </>
  );
};
