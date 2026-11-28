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

interface RichLessonContentProps {
  content: string;
  className?: string;
  onInteract?: () => void;
}

/**
 * Renders sanitized lesson HTML and upgrades simulator embeds/tokens
 * into live React portals (no iframe).
 */
export const RichLessonContent: React.FC<RichLessonContentProps> = ({
  content,
  className = '',
  onInteract,
}) => {
  const htmlHostRef = useRef<HTMLDivElement | null>(null);
  const [portalTargets, setPortalTargets] = useState<HTMLElement[]>([]);
  const [siChallengeTargets, setSiChallengeTargets] = useState<HTMLElement[]>([]);
  const [excelChallengeTargets, setExcelChallengeTargets] = useState<HTMLElement[]>([]);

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

    return () => {
      setPortalTargets([]);
      setSiChallengeTargets([]);
      setExcelChallengeTargets([]);
      if (htmlHostRef.current) {
        htmlHostRef.current.innerHTML = '';
      }
    };
  }, [processedHtml]);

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
          <React.Suspense
            key={`si-challenge-portal-${idx}`}
            fallback={
              <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
            }
          >
            <IfChallengeSimulator3D onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
      {excelChallengeTargets.map((target, idx) =>
        createPortal(
          <React.Suspense
            key={`excel-challenge-portal-${idx}`}
            fallback={
              <div className="h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 animate-pulse" />
            }
          >
            <ExcelChallengeSimulator onInteract={onInteract} />
          </React.Suspense>,
          target
        )
      )}
    </>
  );
};
