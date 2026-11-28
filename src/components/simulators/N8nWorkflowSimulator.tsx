import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  HelpCircle,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  NOCODE_WORKFLOW_CHALLENGES,
  validateWorkflowChallenge,
  type WorkflowChallengeItem,
  type WorkflowSelection,
} from '../NoCodeWorkflowSimulator';

export interface N8nWorkflowSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const N8N_SCENARIOS: WorkflowChallengeItem[] = NOCODE_WORKFLOW_CHALLENGES.filter(
  (c) => c.platformLabel === 'n8n' || c.platformLabel === 'Make / n8n'
);

export const N8nWorkflowSimulator: React.FC<N8nWorkflowSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const scenarios = N8N_SCENARIOS.length > 0 ? N8N_SCENARIOS : NOCODE_WORKFLOW_CHALLENGES;
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const current = scenarios[scenarioIdx] ?? scenarios[0];

  const [selectionsById, setSelectionsById] = useState<Record<number, WorkflowSelection>>({});
  const [runLog, setRunLog] = useState<ReturnType<typeof validateWorkflowChallenge> | null>(null);
  const [inspectedTab, setInspectedTab] = useState<'input' | 'expression' | 'output'>('expression');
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

  const handleExecuteWorkflow = () => {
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

  const nodeCards = [
    {
      id: 'trigger',
      badge: 'TRIGGER',
      title: current.triggerOptions.find((o) => o.id === selection.triggerId)?.label ?? '',
      expr: '{{ $json.body }}',
    },
    {
      id: 'ai',
      badge: 'AI AGENT',
      title: current.aiOptions.find((o) => o.id === selection.aiId)?.label ?? '',
      expr: '{{ $json.output }}',
    },
    {
      id: 'if',
      badge: 'IF / ROUTER',
      title: current.logicOptions.find((o) => o.id === selection.logicId)?.label ?? '',
      expr: '{{ $json.urgencia === "Alta" }}',
    },
    {
      id: 'action',
      badge: 'ACTION NODE',
      title: current.actionOptions.find((o) => o.id === selection.actionId)?.label ?? '',
      expr: '{{ $("AI Agent").item.json }}',
    },
  ];

  return (
    <div className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Simulador de Flujos por Nodos n8n
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Orquesta nodos Trigger, AI Chain, condicionales IF y expresiones JSON entre nodos
            </p>
          </div>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          Workflow {scenarioIdx + 1}/{scenarios.length}
        </span>
      </div>

      {/* Workflow Tabs */}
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
                ? 'bg-rose-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-rose-400'
            }`}
          >
            {idx + 1}. {sc.title.split(' ').slice(0, 4).join(' ')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Zone 1: Node Canvas + JSON Expression Viewer */}
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/60 dark:bg-[#0B1220]">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                Canvas n8n · {current.domain}
              </span>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {nodeCards.map((node, index) => {
              const checkIdx = index === 1 ? 2 : index === 2 ? 1 : index;
              const nodeStatus = runLog?.nodeResults[checkIdx];
              return (
                <div
                  key={node.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold tracking-wider text-rose-600 dark:text-rose-400">
                      {node.badge}
                    </span>
                    {nodeStatus &&
                      (nodeStatus.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                      ))}
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{node.title}</p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {node.expr}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Data Inspector */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3 py-2 bg-slate-50 dark:bg-slate-950/60">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <Terminal className="w-3.5 h-3.5 text-rose-500" />
                Inspector de datos del nodo
              </span>
              <div className="flex items-center gap-1">
                {(['input', 'expression', 'output'] as const).map((tabId) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setInspectedTab(tabId)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      inspectedTab === tabId
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tabId === 'input' ? 'INPUT' : tabId === 'expression' ? 'EXPRESIÓN' : 'OUTPUT'}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3 text-xs font-mono text-slate-800 dark:text-slate-200 break-words">
              {inspectedTab === 'input' && current.sampleTrace.inputPayload}
              {inspectedTab === 'expression' &&
                '{{ $json.urgencia || $("AI Agent").item.json.prioridad }}'}
              {inspectedTab === 'output' &&
                (runLog?.valid
                  ? current.sampleTrace.finalActionResult
                  : 'Ejecuta el flujo para inspeccionar el JSON resultante.')}
            </div>
          </div>

          {runLog && (
            <div
              className={`rounded-xl border p-3 text-xs ${
                runLog.valid
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/25 text-red-900 dark:text-red-200'
              }`}
            >
              <p className="font-bold">{runLog.feedback}</p>
              {!runLog.valid && (
                <ul className="mt-1.5 space-y-1">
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

        {/* Zone 2: Node Parameter Editor */}
        <div className="p-4 sm:p-5 space-y-4 bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Parámetros de nodos n8n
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
                Nodo Trigger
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
                Nodo AI Agent / LLM Chain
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
                Nodo IF / Condicional de Enrutamiento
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
                Nodo de Salida (Webhook / App)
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
            onClick={handleExecuteWorkflow}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white transition-colors min-h-[42px]"
          >
            <Play className="w-4 h-4" />
            <span>Execute Workflow (Probar nodos n8n)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
