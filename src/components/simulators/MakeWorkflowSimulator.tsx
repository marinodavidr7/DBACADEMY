import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Filter,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Workflow,
  XCircle,
} from 'lucide-react';
import {
  NOCODE_WORKFLOW_CHALLENGES,
  validateWorkflowChallenge,
  type WorkflowChallengeItem,
  type WorkflowSelection,
} from '../NoCodeWorkflowSimulator';

export interface MakeWorkflowSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const MAKE_SCENARIOS: WorkflowChallengeItem[] = NOCODE_WORKFLOW_CHALLENGES.filter(
  (c) => c.platformLabel === 'Make' || c.platformLabel === 'Make / n8n'
);

export const MakeWorkflowSimulator: React.FC<MakeWorkflowSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const scenarios = MAKE_SCENARIOS.length > 0 ? MAKE_SCENARIOS : NOCODE_WORKFLOW_CHALLENGES;
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const current = scenarios[scenarioIdx] ?? scenarios[0];

  const [selectionsById, setSelectionsById] = useState<Record<number, WorkflowSelection>>({});
  const [runLog, setRunLog] = useState<ReturnType<typeof validateWorkflowChallenge> | null>(null);
  const [activeNodeStage, setActiveNodeStage] = useState<'trigger' | 'filter' | 'ai' | 'action'>('trigger');
  const [showHint, setShowHint] = useState(false);

  const selection: WorkflowSelection = useMemo(
    () =>
      selectionsById[current.id] ?? {
        triggerId: current.triggerOptions[0]?.id ?? '',
        logicId: current.logicOptions[0]?.id ?? '',
        aiId: current.aiOptions[0]?.id ?? '',
        actionId: current.actionOptions[0]?.id ?? '',
      },
    [selectionsById, current]
  );

  const updateSelection = (patch: Partial<WorkflowSelection>) => {
    setSelectionsById((prev) => ({
      ...prev,
      [current.id]: { ...selection, ...patch },
    }));
    setRunLog(null);
  };

  const handleRunScenario = () => {
    const result = validateWorkflowChallenge(current, selection);
    setRunLog(result);
    onInteract?.();
  };

  const handleReset = () => {
    setSelectionsById((prev) => {
      const next = { ...prev };
      delete next[current.id];
      return next;
    });
    setRunLog(null);
    setShowHint(false);
  };

  const selectedLabels = {
    trigger: current.triggerOptions.find((o) => o.id === selection.triggerId)?.label ?? 'Sin definir',
    filter: current.logicOptions.find((o) => o.id === selection.logicId)?.label ?? 'Sin definir',
    ai: current.aiOptions.find((o) => o.id === selection.aiId)?.label ?? 'Sin definir',
    action: current.actionOptions.find((o) => o.id === selection.actionId)?.label ?? 'Sin definir',
  };

  const nodeDefinitions: Array<{
    key: 'trigger' | 'filter' | 'ai' | 'action';
    step: string;
    title: string;
    label: string;
    accent: string;
  }> = [
    {
      key: 'trigger',
      step: 'Módulo 1',
      title: 'Trigger / Webhook',
      label: selectedLabels.trigger,
      accent: 'border-violet-400 dark:border-violet-600 bg-violet-50/80 dark:bg-violet-950/40 text-violet-800 dark:text-violet-200',
    },
    {
      key: 'filter',
      step: 'Filtro',
      title: 'Router / Condición',
      label: selectedLabels.filter,
      accent: 'border-amber-400 dark:border-amber-600 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
    },
    {
      key: 'ai',
      step: 'Módulo 2',
      title: 'Módulo IA + Parse JSON',
      label: selectedLabels.ai,
      accent: 'border-blue-400 dark:border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200',
    },
    {
      key: 'action',
      step: 'Módulo 3',
      title: 'App Destino',
      label: selectedLabels.action,
      accent: 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200',
    },
  ];

  return (
    <div className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
            <Workflow className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Simulador de Escenarios Make
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Conecta módulos circulares, configura filtros entre rutas y ejecuta Bundles en vivo
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Escenario {scenarioIdx + 1}/{scenarios.length}
          </span>
        </div>
      </div>

      {/* Scenario Selector */}
      <div className="px-4 py-2.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {scenarios.map((sc, idx) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => {
              setScenarioIdx(idx);
              setRunLog(null);
              setShowHint(false);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors min-h-[34px] ${
              idx === scenarioIdx
                ? 'bg-violet-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-violet-400'
            }`}
          >
            {idx + 1}. {sc.title.split(' ').slice(0, 4).join(' ')}
          </button>
        ))}
      </div>

      {/* Two-Zone Sandbox Layout: Visual Canvas + Right Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Zone 1: Visual Make Scenario Canvas */}
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/50 dark:bg-[#0B1220]">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                Lienzo del escenario · {current.domain}
              </span>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-violet-600 dark:hover:text-violet-300"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{showHint ? 'Ocultar pista' : 'Ver pista'}</span>
              </button>
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{current.title}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{current.prompt}</p>
            {showHint && (
              <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                {current.hint}
              </p>
            )}
          </div>

          {/* Horizontal Pipeline Nodes */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
              {nodeDefinitions.map((node, index) => {
                const nodeResult = runLog?.nodeResults[index];
                const isSelected = activeNodeStage === node.key;
                return (
                  <button
                    key={node.key}
                    type="button"
                    onClick={() => setActiveNodeStage(node.key)}
                    className={`relative text-left rounded-xl border p-3 transition-all flex flex-col justify-between gap-2 min-h-[104px] ${
                      isSelected ? 'ring-2 ring-violet-500 ring-offset-1 dark:ring-offset-slate-900' : ''
                    } ${node.accent}`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1">
                        {node.key === 'filter' && <Filter className="w-3 h-3" />}
                        {node.key === 'ai' && <Sparkles className="w-3 h-3" />}
                        {node.step}
                      </span>
                      {nodeResult ? (
                        nodeResult.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                        )
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-medium opacity-80">{node.title}</p>
                      <p className="text-xs font-bold leading-snug mt-0.5">{node.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bundle Execution Trace */}
          {runLog && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                runLog.valid
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25'
                  : 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold flex items-center gap-1.5 ${
                    runLog.valid
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-red-800 dark:text-red-300'
                  }`}
                >
                  {runLog.valid ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  {runLog.feedback}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {runLog.valid ? '4/4 operaciones OK' : 'Revisar módulos'}
                </span>
              </div>

              {runLog.valid ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-white/80 dark:bg-slate-900/70 p-2">
                    <p className="font-semibold text-slate-500 dark:text-slate-400">Bundle de entrada</p>
                    <p className="font-mono text-slate-800 dark:text-slate-200 mt-1 break-words">
                      {current.sampleTrace.inputPayload}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-white/80 dark:bg-slate-900/70 p-2">
                    <p className="font-semibold text-slate-500 dark:text-slate-400">Salida Parse JSON</p>
                    <p className="font-mono text-slate-800 dark:text-slate-200 mt-1 break-words">
                      {current.sampleTrace.aiOutput}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-white/80 dark:bg-slate-900/70 p-2">
                    <p className="font-semibold text-slate-500 dark:text-slate-400">Acción final</p>
                    <p className="text-slate-800 dark:text-slate-200 mt-1">
                      {current.sampleTrace.finalActionResult}
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="space-y-1 text-xs text-red-800 dark:text-red-200">
                  {runLog.nodeResults
                    .filter((n) => !n.passed)
                    .map((n) => (
                      <li key={n.stage}>
                        <strong>{n.stage}:</strong> {n.message}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Zone 2: Module Configurator Inspector */}
        <div className="p-4 sm:p-5 space-y-4 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Inspector de módulos Make
            </h4>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                1. Módulo Trigger (Disparador)
              </span>
              <select
                value={selection.triggerId}
                onChange={(e) => updateSelection({ triggerId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {current.triggerOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                2. Filtro / Regla entre módulos
              </span>
              <select
                value={selection.logicId}
                onChange={(e) => updateSelection({ logicId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {current.logicOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                3. Módulo de Inteligencia Artificial
              </span>
              <select
                value={selection.aiId}
                onChange={(e) => updateSelection({ aiId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {current.aiOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                4. Módulo de Acción Final
              </span>
              <select
                value={selection.actionId}
                onChange={(e) => updateSelection({ actionId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {current.actionOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={handleRunScenario}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 px-4 py-2.5 text-xs font-bold text-white transition-colors min-h-[42px]"
          >
            <Play className="w-4 h-4" />
            <span>Run Once (Ejecutar escenario Make)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
