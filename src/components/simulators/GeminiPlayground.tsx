import React, { useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Mail,
  Play,
  RotateCcw,
  Sparkles,
  Table,
  XCircle,
} from 'lucide-react';
import {
  ADVANCED_PROMPT_CHALLENGES,
  evaluateAdvancedPromptChallenge,
  type PromptChallengeValidation,
} from '../AdvancedPromptStudioSimulator';

export interface GeminiPlaygroundProps {
  onInteract?: () => void;
  className?: string;
}

const GEMINI_PRESETS = ADVANCED_PROMPT_CHALLENGES.filter(
  (c) => c.preferredModel === 'gemini'
);

const WORKSPACE_SOURCES = [
  { id: 'gmail', label: 'Gmail (Correos)', icon: Mail },
  { id: 'drive', label: 'Google Drive (PDF/Docs)', icon: FolderOpen },
  { id: 'sheets', label: 'Google Sheets (Tablas)', icon: Table },
] as const;

export const GeminiPlayground: React.FC<GeminiPlaygroundProps> = ({
  onInteract,
  className = '',
}) => {
  const presets = GEMINI_PRESETS.length > 0 ? GEMINI_PRESETS : ADVANCED_PROMPT_CHALLENGES;
  const [presetIdx, setPresetIdx] = useState(0);
  const current = presets[presetIdx] ?? presets[0];

  const [gemInstructions, setGemInstructions] = useState(current.starterSystemPrompt);
  const [selectedBlocks, setSelectedBlocks] = useState<string[]>([]);
  const [enabledSources, setEnabledSources] = useState<string[]>(['gmail', 'sheets']);
  const [testInput, setTestInput] = useState(
    'Necesito organizar mi semana y revisar los comprobantes pendientes sin inventar fechas.'
  );
  const [result, setResult] = useState<PromptChallengeValidation | null>(null);

  const selectPreset = (idx: number) => {
    const next = presets[idx] ?? presets[0];
    setPresetIdx(idx);
    setGemInstructions(next.starterSystemPrompt);
    setSelectedBlocks([]);
    setResult(null);
  };

  const toggleBlock = (blockId: string, snippet: string) => {
    const exists = selectedBlocks.includes(blockId);
    const nextBlocks = exists
      ? selectedBlocks.filter((b) => b !== blockId)
      : [...selectedBlocks, blockId];
    setSelectedBlocks(nextBlocks);
    if (!exists && !gemInstructions.includes(snippet)) {
      setGemInstructions((prev) => `${prev.trim()}\n${snippet}`.trim());
    }
    setResult(null);
  };

  const toggleSource = (sourceId: string) => {
    setEnabledSources((prev) =>
      prev.includes(sourceId) ? prev.filter((s) => s !== sourceId) : [...prev, sourceId]
    );
  };

  const handleRunGemini = () => {
    const evaluation = evaluateAdvancedPromptChallenge(
      current,
      gemInstructions,
      selectedBlocks,
      'gemini'
    );
    setResult(evaluation);
    onInteract?.();
  };

  return (
    <div className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Gemini & Gems Workspace Playground
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configura Gems con ejemplos Few-Shot, contexto de Google Workspace y preguntas clarificadoras
            </p>
          </div>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {enabledSources.length}/3 fuentes Workspace
        </span>
      </div>

      {/* Preset Tabs */}
      <div className="px-4 py-2.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {presets.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPreset(idx)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors min-h-[34px] ${
              idx === presetIdx
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-500'
            }`}
          >
            {p.technique.split('(')[0].trim()}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Zone 1: Gem Persona + Workspace Grounding */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              Configuración del Gemini Gem
            </p>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{current.title}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">{current.promptGoal}</p>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
              Fuentes de contexto Google Workspace conectadas
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {WORKSPACE_SOURCES.map((src) => {
                const Icon = src.icon;
                const active = enabledSources.includes(src.id);
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => toggleSource(src.id)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold flex items-center gap-2 transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{src.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
              Bloques recomendados (Few-Shot y verificación)
            </span>
            <div className="space-y-1.5">
              {current.blockOptions.map((block) => {
                const active = selectedBlocks.includes(block.id);
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => toggleBlock(block.id, block.snippet)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-900 dark:text-blue-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    <p className="font-semibold">{block.label}</p>
                    <p className="text-[11px] opacity-80 mt-0.5 whitespace-pre-line">{block.snippet}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gemini-gem-instructions"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Instrucciones del Gem
              </label>
              <button
                type="button"
                onClick={() => {
                  setGemInstructions(current.recommendedSystemPrompt);
                  setSelectedBlocks(current.requiredBlocks);
                  setResult(null);
                }}
                className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline"
              >
                Cargar plantilla experta
              </button>
            </div>
            <textarea
              id="gemini-gem-instructions"
              rows={5}
              value={gemInstructions}
              onChange={(e) => {
                setGemInstructions(e.target.value);
                setResult(null);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Zone 2: Gemini Test Runner */}
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/50 dark:bg-[#0B1220]">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Consulta de prueba al Gem
            </span>
            <textarea
              rows={3}
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunGemini}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white transition-colors min-h-[42px]"
            >
              <Play className="w-4 h-4" />
              <span>Probar respuesta de Gemini</span>
            </button>
            <button
              type="button"
              onClick={() => selectPreset(presetIdx)}
              aria-label="Restablecer Gem"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[42px]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {result ? (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3.5 space-y-2 ${
                  result.valid
                    ? 'border-blue-300 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/25'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Salida simulada de Gemini
                  </span>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                    Precisión: {Math.round(result.scoreRatio * 100)}%
                  </span>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs font-mono text-slate-800 dark:text-slate-100">
                  {result.simulatedOutput}
                </pre>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Fuentes consultadas: {enabledSources.length > 0 ? enabledSources.join(', ') : 'Ninguna'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Validación de reglas del Gem
                </p>
                {result.checks.map((chk) => (
                  <div key={chk.label} className="flex items-center gap-2 text-xs">
                    {chk.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                    )}
                    <span className="text-slate-700 dark:text-slate-200">{chk.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Conecta las fuentes de Workspace, activa ejemplos Few-Shot o reglas de verificación y pulsa{' '}
              <strong>Probar respuesta de Gemini</strong>.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
