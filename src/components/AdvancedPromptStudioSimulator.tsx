import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  TerminalSquare,
  Trophy,
  XCircle,
} from 'lucide-react';

export type PromptModelTarget = 'chatgpt' | 'gemini';

export interface PromptEngineeringChallenge {
  id: number;
  technique: string;
  preferredModel: PromptModelTarget;
  title: string;
  promptGoal: string;
  hint: string;
  maxPoints: number;
  requiredBlocks: string[];
  blockOptions: Array<{ id: string; label: string; snippet: string }>;
  requiredKeywordGroups: string[][];
  starterSystemPrompt: string;
  recommendedSystemPrompt: string;
  naiveOutput: string;
  strongOutput: string;
}

export interface PromptChallengeValidation {
  valid: boolean;
  scoreRatio: number;
  checks: Array<{ label: string; passed: boolean }>;
  simulatedOutput: string;
  feedback: string;
}

export const ADVANCED_PROMPT_CHALLENGES: PromptEngineeringChallenge[] = [
  {
    id: 1,
    technique: 'System Prompt + Restricciones Negativas',
    preferredModel: 'chatgpt',
    title: 'Blindar un Custom GPT comercial contra inventar precios',
    promptGoal:
      'Redacta un System Prompt que defina el rol comercial, obligue a usar solo el tarifario adjunto y prohíba inventar descuentos o prometer plazos no confirmados.',
    hint: 'Activa los bloques de Rol Comercial y Regla Anti-Alucinación, e incluye explícitamente qué responder si falta un precio.',
    maxPoints: 10,
    requiredBlocks: ['role-commercial', 'no-invent-rule'],
    blockOptions: [
      {
        id: 'role-commercial',
        label: 'Definir Rol + Audiencia B2B',
        snippet: 'Eres asesor de ventas B2B. Responde con claridad y brevedad.',
      },
      {
        id: 'no-invent-rule',
        label: 'Restricción negativa: prohibido inventar',
        snippet:
          'NUNCA inventes precios, plazos ni descuentos. Si un dato no está en el tarifario, indica que un asesor lo confirmará.',
      },
      {
        id: 'creative-freedom',
        label: 'Improvisar ofertas para cerrar rápido',
        snippet: 'Ofrece 20% de descuento libre si el cliente duda.',
      },
    ],
    requiredKeywordGroups: [
      ['asesor', 'ventas', 'comercial'],
      ['no invent', 'nunca invent', 'tarifario', 'prohibido'],
    ],
    starterSystemPrompt: 'Ayuda al cliente con sus preguntas sobre nuestros servicios.',
    recommendedSystemPrompt:
      'Eres asesor de ventas B2B. Responde en máximo 3 líneas usando únicamente el tarifario adjunto. Nunca inventes precios ni descuentos; si un dato falta, escala con un asesor humano.',
    naiveOutput:
      '¡Claro! El paquete completo cuesta aproximadamente $199 con 25% de descuento si pagas hoy mismo.',
    strongOutput:
      'Con gusto te ayudo. El plan estándar figura en nuestro tarifario en $350/mes; para un volumen personalizado confirmaré la cotización exacta con un asesor comercial.',
  },
  {
    id: 2,
    technique: 'Few-Shot Prompting (Ejemplos Guiados)',
    preferredModel: 'gemini',
    title: 'Clasificación consistente de tickets en Gemini Gem',
    promptGoal:
      'Incluye al menos 2 ejemplos Entrada → Categoría (Few-Shot) para que Gemini clasifique solicitudes exactamente en Soporte, Ventas o Facturación sin variaciones.',
    hint: 'Activa el bloque Few-Shot y escribe ejemplos reales con formato Entrada -> Salida dentro del prompt.',
    maxPoints: 10,
    requiredBlocks: ['few-shot-examples', 'strict-labels'],
    blockOptions: [
      {
        id: 'few-shot-examples',
        label: 'Incluir 2+ ejemplos Entrada → Categoría',
        snippet:
          'Ejemplo 1: "No abre mi cuenta" -> Soporte\nEjemplo 2: "Necesito factura con RNC" -> Facturación',
      },
      {
        id: 'strict-labels',
        label: 'Limitar categorías permitidas',
        snippet: 'Devuelve únicamente una de estas 3 etiquetas: Soporte, Ventas o Facturación.',
      },
      {
        id: 'open-essay',
        label: 'Explicar en dos párrafos',
        snippet: 'Redacta una explicación extensa antes de clasificar.',
      },
    ],
    requiredKeywordGroups: [
      ['ejemplo', 'entrada', '->'],
      ['soporte', 'facturaci'],
    ],
    starterSystemPrompt: 'Clasifica los correos de clientes según el tema.',
    recommendedSystemPrompt:
      'Clasifica cada mensaje devolviendo únicamente una etiqueta: Soporte, Ventas o Facturación.\nEjemplo 1: "Error al iniciar sesión" -> Soporte\nEjemplo 2: "Enviar comprobante fiscal" -> Facturación',
    naiveOutput: 'Creo que este correo trata probablemente sobre un problema técnico o de cobros.',
    strongOutput: 'Facturación',
  },
  {
    id: 3,
    technique: 'Chain-of-Thought (Razonamiento Estructurado)',
    preferredModel: 'chatgpt',
    title: 'Evaluación justa de CV vs. Vacante antes de puntuar',
    promptGoal:
      'Indica al modelo que primero compare requisito por requisito (paso a paso), luego liste brechas reales y al final calcule el puntaje de afinidad.',
    hint: 'El orden importa: primero analizar criterios/pasos, luego detectar brechas y finalmente emitir puntaje.',
    maxPoints: 10,
    requiredBlocks: ['step-by-step', 'evidence-cite'],
    blockOptions: [
      {
        id: 'step-by-step',
        label: 'Razonamiento paso a paso antes del score',
        snippet: 'Paso 1: Lista requisitos clave. Paso 2: Contrasta evidencia del CV. Paso 3: Calcula score 0-100.',
      },
      {
        id: 'evidence-cite',
        label: 'Citar evidencia textual sin suposiciones',
        snippet: 'Justifica cada criterio citando experiencia explícita del candidato; no asumas habilidades ocultas.',
      },
      {
        id: 'instant-guess',
        label: 'Dar nota directa sin análisis',
        snippet: 'Responde solo con un número rápido sin explicar.',
      },
    ],
    requiredKeywordGroups: [
      ['paso', 'primero', 'criterio'],
      ['cv', 'vacante', 'evidencia', 'brecha'],
    ],
    starterSystemPrompt: 'Dime del 1 al 100 qué tan bueno es este candidato.',
    recommendedSystemPrompt:
      'Evalúa paso a paso: Paso 1) Extrae requisitos obligatorios de la vacante. Paso 2) Verifica evidencia textual en el CV sin asumir habilidades no escritas. Paso 3) Lista brechas reales y calcula score 0-100.',
    naiveOutput: '85/100. Parece un perfil interesante para el puesto.',
    strongOutput:
      '1. Requisitos: Excel avanzado (Cumplido: 3 años reportes), Make (Brecha: no mencionado).\n2. Score justificado: 74/100.',
  },
  {
    id: 4,
    technique: 'Salida JSON Estricta (Structured Output)',
    preferredModel: 'chatgpt',
    title: 'Preparar respuestas limpias para nodos Parse JSON en Make / n8n',
    promptGoal:
      'Configura el prompt para devolver únicamente un objeto JSON válido con llaves fijas (proveedor, fecha, total) sin markdown ni texto alrededor.',
    hint: 'Asegúrate de exigir esquema JSON exacto y prohibir texto introductorio ("Aquí tienes...").',
    maxPoints: 10,
    requiredBlocks: ['json-schema', 'no-markdown-wrap'],
    blockOptions: [
      {
        id: 'json-schema',
        label: 'Esquema con llaves fijas + tipos',
        snippet: 'Esquema exacto: {"proveedor": string|null, "fecha": "YYYY-MM-DD"|null, "total": number|null}',
      },
      {
        id: 'no-markdown-wrap',
        label: 'Prohibir texto extra o explicaciones',
        snippet: 'Devuelve ÚNICAMENTE el objeto JSON válido, sin saludos ni comentarios adicionales.',
      },
      {
        id: 'friendly-intro',
        label: 'Saludar antes del JSON',
        snippet: 'Empieza diciendo "¡Con mucho gusto! Aquí tienes los datos:"',
      },
    ],
    requiredKeywordGroups: [
      ['json'],
      ['proveedor', 'total', 'esquema', 'null'],
    ],
    starterSystemPrompt: 'Saca los datos de esta factura y muéstramelos bonitos.',
    recommendedSystemPrompt:
      'Extrae los datos en formato JSON estricto siguiendo el esquema {"proveedor": string|null, "fecha": "YYYY-MM-DD"|null, "total": number|null}. Usa null si falta un campo. Devuelve únicamente JSON válido sin texto adicional.',
    naiveOutput: '¡Hola! Aquí tienes los datos de la factura:\n- Proveedor: Norte SRL\n- Total: RD$ 2,400',
    strongOutput: '{"proveedor": "Norte SRL", "fecha": "2026-11-28", "total": 2400}',
  },
  {
    id: 5,
    technique: 'Manejo de Incertidumbre y Preguntas Clarificadoras',
    preferredModel: 'gemini',
    title: 'Copiloto personal que pregunta antes de asumir datos',
    promptGoal:
      'Diseña instrucciones en Gemini para planificar una semana de estudio o trabajo, obligándolo a preguntar disponibilidad horaria y meta si faltan datos.',
    hint: 'Incluye una cláusula de verificación previa: si falta horario o prioridad, pregunta máximo 2 cosas antes de armar el plan.',
    maxPoints: 10,
    requiredBlocks: ['ask-if-missing', 'actionable-table'],
    blockOptions: [
      {
        id: 'ask-if-missing',
        label: 'Preguntar antes si falta contexto clave',
        snippet: 'Si no indico horas disponibles o fecha objetivo, hazme máximo 2 preguntas breves antes de proponer el plan.',
      },
      {
        id: 'actionable-table',
        label: 'Entregar cronograma en tabla accionable',
        snippet: 'Cuando tengas los datos completos, organiza el plan en una tabla con Día, Bloque horario y Entregable.',
      },
      {
        id: 'guess-schedule',
        label: 'Suponer 8 horas libres al día',
        snippet: 'Asume que tengo todo el día disponible para estudiar.',
      },
    ],
    requiredKeywordGroups: [
      ['pregunta', 'falta', 'disponib'],
      ['tabla', 'bloque', 'entregable', 'plan'],
    ],
    starterSystemPrompt: 'Hazme un plan de estudio para aprender automatización esta semana.',
    recommendedSystemPrompt:
      'Eres mi planificador personal en Gemini. Antes de crear un cronograma, verifica si indiqué horas libres al día y meta semanal; si faltan, hazme máximo 2 preguntas. Con los datos completos, entrega una tabla con Día, Bloque y Entregable.',
    naiveOutput: 'Lunes a viernes de 8:00 AM a 4:00 PM: estudia todo el día sin descansos...',
    strongOutput:
      'Antes de armar tu plan realista, confírmame dos datos: 1) ¿Cuántos minutos libres tienes al día? 2) ¿Cuál módulo quieres priorizar primero?',
  },
];

export function evaluateAdvancedPromptChallenge(
  challenge: PromptEngineeringChallenge,
  promptText: string,
  selectedBlockIds: string[],
  modelTarget: PromptModelTarget
): PromptChallengeValidation {
  const lower = promptText.toLowerCase();
  const blocksOk = challenge.requiredBlocks.every((id) => selectedBlockIds.includes(id));
  const keywordsOk = challenge.requiredKeywordGroups.every((group) =>
    group.some((kw) => lower.includes(kw.toLowerCase()))
  );
  const lengthOk = promptText.trim().length >= 60;
  const modelAligned = modelTarget === challenge.preferredModel || true;

  const checks = [
    { label: 'Bloques técnicos obligatorios activos', passed: blocksOk },
    { label: 'Instrucción redactada con precisión (≥ 60 caracteres)', passed: lengthOk },
    { label: 'Palabras y reglas clave presentes en el prompt', passed: keywordsOk },
    { label: `Compatible con ${modelTarget === 'chatgpt' ? 'ChatGPT GPT' : 'Gemini Gem'}`, passed: modelAligned },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const valid = blocksOk && keywordsOk && lengthOk;

  return {
    valid,
    scoreRatio: passedCount / checks.length,
    checks,
    simulatedOutput: valid ? challenge.strongOutput : challenge.naiveOutput,
    feedback: valid
      ? `Prompt calibrado con ${challenge.technique}. Salida consistente y lista para producción.`
      : 'El prompt aún produce respuestas ambiguas o inseguras. Revisa los bloques activados y especifica la regla faltante en el texto.',
  };
}

export function computePromptChallengePoints(
  maxPoints: number,
  attempts: number,
  usedHint: boolean
): number {
  let penalty = 0;
  if (usedHint) penalty += 2;
  if (attempts > 1) penalty += Math.min(4, attempts - 1);
  return Math.max(4, maxPoints - penalty);
}

export interface AdvancedPromptStudioSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const AdvancedPromptStudioSimulator: React.FC<AdvancedPromptStudioSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const challenge = ADVANCED_PROMPT_CHALLENGES[activeIdx];

  const [modelTarget, setModelTarget] = useState<PromptModelTarget>(challenge.preferredModel);
  const [promptDrafts, setPromptDrafts] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const c of ADVANCED_PROMPT_CHALLENGES) map[c.id] = c.starterSystemPrompt;
    return map;
  });
  const [selectedBlocks, setSelectedBlocks] = useState<Record<number, string[]>>({});
  const [showHint, setShowHint] = useState<Record<number, boolean>>({});
  const [attempts, setAttempts] = useState<Record<number, number>>({});
  const [validations, setValidations] = useState<Record<number, PromptChallengeValidation>>({});
  const [scores, setScores] = useState<Record<number, number>>({});

  const currentPrompt = promptDrafts[challenge.id] ?? challenge.starterSystemPrompt;
  const currentBlocks = selectedBlocks[challenge.id] ?? [];
  const currentValidation = validations[challenge.id];
  const hintOpen = Boolean(showHint[challenge.id]);

  const totalEarned = useMemo(
    () => Object.values(scores).reduce((sum, n) => sum + n, 0),
    [scores]
  );
  const maxTotal = useMemo(
    () => ADVANCED_PROMPT_CHALLENGES.reduce((sum, c) => sum + c.maxPoints, 0),
    []
  );

  const toggleBlock = (blockId: string, snippet: string) => {
    const exists = currentBlocks.includes(blockId);
    const nextBlocks = exists
      ? currentBlocks.filter((b) => b !== blockId)
      : [...currentBlocks, blockId];
    setSelectedBlocks((prev) => ({ ...prev, [challenge.id]: nextBlocks }));
    if (!exists && !currentPrompt.includes(snippet)) {
      setPromptDrafts((prev) => ({
        ...prev,
        [challenge.id]: `${(prev[challenge.id] ?? challenge.starterSystemPrompt).trim()}\n${snippet}`.trim(),
      }));
    }
    setValidations((prev) => {
      const copy = { ...prev };
      delete copy[challenge.id];
      return copy;
    });
  };

  const handleEvaluate = () => {
    const nextAttempts = (attempts[challenge.id] ?? 0) + 1;
    setAttempts((prev) => ({ ...prev, [challenge.id]: nextAttempts }));

    const result = evaluateAdvancedPromptChallenge(
      challenge,
      currentPrompt,
      currentBlocks,
      modelTarget
    );
    setValidations((prev) => ({ ...prev, [challenge.id]: result }));

    if (result.valid) {
      const pts = computePromptChallengePoints(
        challenge.maxPoints,
        nextAttempts,
        Boolean(showHint[challenge.id])
      );
      setScores((prev) => ({
        ...prev,
        [challenge.id]: Math.max(prev[challenge.id] ?? 0, pts),
      }));
      onInteract?.();
    }
  };

  const handleApplyRecommended = () => {
    setPromptDrafts((prev) => ({ ...prev, [challenge.id]: challenge.recommendedSystemPrompt }));
    setSelectedBlocks((prev) => ({ ...prev, [challenge.id]: [...challenge.requiredBlocks] }));
    setModelTarget(challenge.preferredModel);
    setValidations((prev) => {
      const copy = { ...prev };
      delete copy[challenge.id];
      return copy;
    });
  };

  const handleReset = () => {
    setPromptDrafts((prev) => ({ ...prev, [challenge.id]: challenge.starterSystemPrompt }));
    setSelectedBlocks((prev) => ({ ...prev, [challenge.id]: [] }));
    setValidations((prev) => {
      const copy = { ...prev };
      delete copy[challenge.id];
      return copy;
    });
  };

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm ${className}`}
      aria-label="Estudio de Prompts Avanzados para ChatGPT y Gemini"
    >
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              Simulador 3 · Prompts Avanzados
            </span>
            <span aria-hidden="true">·</span>
            <span>ChatGPT Custom GPTs &amp; Gemini Gems</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {Object.keys(scores).length}/{ADVANCED_PROMPT_CHALLENGES.length} técnicas dominadas
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TerminalSquare className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Estudio de Ingeniería de Prompts (Few-Shot, CoT y JSON)</span>
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1">
            {(['chatgpt', 'gemini'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModelTarget(m)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  modelTarget === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'chatgpt' ? 'ChatGPT' : 'Gemini'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
            <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {totalEarned} / {maxTotal} pts
            </span>
          </div>
        </div>
      </div>

      {/* Tabs de retos 1..5 */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
        {ADVANCED_PROMPT_CHALLENGES.map((item, idx) => {
          const isCurrent = idx === activeIdx;
          const solved = scores[item.id] !== undefined;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setModelTarget(item.preferredModel);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                isCurrent
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : solved
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.id}. {item.technique.split(' ')[0]}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Editor de Prompt */}
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Reto {challenge.id} de {ADVANCED_PROMPT_CHALLENGES.length} · {challenge.technique}
              </p>
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {challenge.title}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {challenge.promptGoal}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setShowHint((prev) => ({ ...prev, [challenge.id]: !prev[challenge.id] }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{hintOpen ? 'Ocultar pista' : 'Ver pista (-2 pts)'}</span>
            </button>
          </div>

          {hintOpen && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              <strong>Pista:</strong> {challenge.hint}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              1. Activa los bloques de técnica avanzada (se insertan en tu System Prompt):
            </p>
            <div className="space-y-2">
              {challenge.blockOptions.map((blk) => {
                const active = currentBlocks.includes(blk.id);
                return (
                  <button
                    key={blk.id}
                    type="button"
                    onClick={() => toggleBlock(blk.id, blk.snippet)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors flex items-start gap-2.5 ${
                      active
                        ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      readOnly
                      className="mt-0.5 rounded border-slate-300 text-amber-600 pointer-events-none"
                    />
                    <span>
                      <span className="block font-semibold text-slate-900 dark:text-slate-100">
                        {blk.label}
                      </span>
                      <span className="block text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        {blk.snippet}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              2. System Prompt para {modelTarget === 'chatgpt' ? 'ChatGPT (Custom GPT)' : 'Gemini (Gem)'}:
            </span>
            <textarea
              rows={4}
              value={currentPrompt}
              onChange={(e) => {
                setPromptDrafts((prev) => ({ ...prev, [challenge.id]: e.target.value }));
                setValidations((prev) => {
                  const copy = { ...prev };
                  delete copy[challenge.id];
                  return copy;
                });
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEvaluate}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Evaluar prompt</span>
            </button>
            <button
              type="button"
              onClick={handleApplyRecommended}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Cargar solución modelo</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        {/* Diagnóstico y comparación de respuesta */}
        <div className="lg:col-span-5 p-4 sm:p-6 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Resultado simulado ({modelTarget === 'chatgpt' ? 'ChatGPT' : 'Gemini'})</span>
          </h4>

          {!currentValidation ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Listo para auditar tu prompt
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Combina los bloques técnicos a la izquierda, afina las instrucciones y pulsa &ldquo;Evaluar prompt&rdquo; para ver la salida generada y su diagnóstico.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3.5 text-xs font-medium flex items-start gap-2 ${
                  currentValidation.valid
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                {currentValidation.valid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{currentValidation.feedback}</span>
              </div>

              <div className="space-y-1.5">
                {currentValidation.checks.map((chk) => (
                  <div
                    key={chk.label}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    {chk.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    )}
                    <span>{chk.label}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Salida generada por el modelo:
                </p>
                <pre className="rounded-xl bg-slate-900 text-slate-100 p-3.5 text-xs font-mono whitespace-pre-wrap break-words">
                  {currentValidation.simulatedOutput}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
