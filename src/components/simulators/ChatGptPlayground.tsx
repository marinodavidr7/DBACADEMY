import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Copy,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ADVANCED_PROMPT_CHALLENGES,
  evaluateAdvancedPromptChallenge,
  type PromptChallengeValidation,
} from '../AdvancedPromptStudioSimulator';

export interface ChatGptPlaygroundProps {
  onInteract?: () => void;
  className?: string;
}

const CHATGPT_PRESETS = ADVANCED_PROMPT_CHALLENGES.filter(
  (c) => c.preferredModel === 'chatgpt'
);

export const ChatGptPlayground: React.FC<ChatGptPlaygroundProps> = ({
  onInteract,
  className = '',
}) => {
  const presets = CHATGPT_PRESETS.length > 0 ? CHATGPT_PRESETS : ADVANCED_PROMPT_CHALLENGES;
  const [presetIdx, setPresetIdx] = useState(0);
  const current = presets[presetIdx] ?? presets[0];

  const [systemPrompt, setSystemPrompt] = useState(current.starterSystemPrompt);
  const [userMessage, setUserMessage] = useState(
    'Hola, necesito cotizar 15 licencias empresariales y que me devuelvas los datos para mi CRM.'
  );
  const [selectedBlocks, setSelectedBlocks] = useState<string[]>([]);
  const [jsonMode, setJsonMode] = useState(false);
  const [temperature, setTemperature] = useState(0.2);
  const [result, setResult] = useState<PromptChallengeValidation | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const selectPreset = (idx: number) => {
    const next = presets[idx] ?? presets[0];
    setPresetIdx(idx);
    setSystemPrompt(next.starterSystemPrompt);
    setSelectedBlocks([]);
    setResult(null);
    setJsonMode(next.id === 4);
  };

  const toggleBlock = (blockId: string, snippet: string) => {
    const exists = selectedBlocks.includes(blockId);
    const nextBlocks = exists
      ? selectedBlocks.filter((b) => b !== blockId)
      : [...selectedBlocks, blockId];
    setSelectedBlocks(nextBlocks);

    if (!exists && !systemPrompt.includes(snippet)) {
      setSystemPrompt((prev) => `${prev.trim()}\n${snippet}`.trim());
    }
    setResult(null);
  };

  const runSimulation = () => {
    const combinedPrompt = jsonMode && !/json/i.test(systemPrompt)
      ? `${systemPrompt}\nFormato obligatorio: JSON válido.`
      : systemPrompt;
    const evaluation = evaluateAdvancedPromptChallenge(
      current,
      combinedPrompt,
      selectedBlocks,
      'chatgpt'
    );
    setResult(evaluation);
    onInteract?.();
  };

  const applyRecommended = () => {
    setSystemPrompt(current.recommendedSystemPrompt);
    setSelectedBlocks(current.requiredBlocks);
    setResult(null);
  };

  const jsonPreviewValid = useMemo(() => {
    if (!result?.simulatedOutput) return false;
    try {
      JSON.parse(result.simulatedOutput);
      return true;
    } catch {
      return false;
    }
  }, [result]);

  return (
    <div className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              ChatGPT & Custom GPT Prompt Playground
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Diseña System Prompts con reglas anti-alucinación, Chain-of-Thought y salida JSON para Make/n8n
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span>Temp: {temperature.toFixed(1)}</span>
          <span aria-hidden="true">·</span>
          <span>{jsonMode ? 'JSON Strict' : 'Texto / Markdown'}</span>
        </div>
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
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
            }`}
          >
            {p.technique.split('(')[0].trim()}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Zone 1: System Instructions & Parameters */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Objetivo del Custom GPT
            </p>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{current.title}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">{current.promptGoal}</p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
              Bloques de ingeniería de prompt
            </span>
            <div className="space-y-1.5">
              {current.blockOptions.map((block) => {
                const active = selectedBlocks.includes(block.id);
                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => toggleBlock(block.id, block.snippet)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors flex items-start gap-2 ${
                      active
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p className="font-semibold">{block.label}</p>
                      <p className="text-[11px] opacity-80 mt-0.5">{block.snippet}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="chatgpt-system-prompt"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                System Prompt (Instrucciones del agente)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={applyRecommended}
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  Cargar plantilla experta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(systemPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedPrompt ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
            <textarea
              id="chatgpt-system-prompt"
              rows={5}
              value={systemPrompt}
              onChange={(e) => {
                setSystemPrompt(e.target.value);
                setResult(null);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Temperatura</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  {temperature.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>

            <label className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">JSON Mode</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exigir objeto válido
                </p>
              </div>
              <input
                type="checkbox"
                checked={jsonMode}
                onChange={(e) => setJsonMode(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
            </label>
          </div>
        </div>

        {/* Zone 2: User Input Test & Simulated ChatGPT Response */}
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/50 dark:bg-[#0B1220]">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mensaje de prueba del usuario (User Prompt)
            </span>
            <textarea
              rows={3}
              value={userMessage}
              onChange={(e) => setUserMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={runSimulation}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition-colors min-h-[42px]"
            >
              <Play className="w-4 h-4" />
              <span>Ejecutar prueba en ChatGPT</span>
            </button>
            <button
              type="button"
              onClick={() => selectPreset(presetIdx)}
              aria-label="Restablecer prompt"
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
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Respuesta simulada de ChatGPT
                  </span>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                    Calidad: {Math.round(result.scoreRatio * 100)}%
                  </span>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs font-mono text-slate-800 dark:text-slate-100">
                  {result.simulatedOutput}
                </pre>
                {jsonMode && (
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Validador JSON:{' '}
                    {jsonPreviewValid
                      ? 'Objeto JSON válido y listo para Make / n8n.'
                      : 'La salida actual contiene texto extra fuera del JSON.'}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Auditoría del Prompt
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
              Activa los bloques técnicos, ajusta tu System Prompt y presiona{' '}
              <strong>Ejecutar prueba en ChatGPT</strong> para evaluar el comportamiento.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
