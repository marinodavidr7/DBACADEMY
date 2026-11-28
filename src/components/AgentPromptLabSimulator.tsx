import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Play,
  RotateCcw,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';

export type AgentTargetPlatform = 'chatgpt' | 'gemini' | 'workflow';
export type AgentOutputFormat = 'text' | 'table' | 'json';

export interface AgentLabScenario {
  id: string;
  domain: 'Negocio' | 'Carrera' | 'Vida';
  title: string;
  objective: string;
  defaultRole: string;
  recommendedRoleKeywords: string[];
  requiredGuardrails: string[];
  requiredTools: string[];
  expectedFormat: AgentOutputFormat;
  guardrailOptions: Array<{ id: string; label: string; description: string }>;
  toolOptions: Array<{ id: string; label: string }>;
  starterPrompt: string;
  samplePrompts: {
    strong: string;
  };
  testInputs: Array<{
    id: string;
    label: string;
    userMessage: string;
    checkType: 'normal' | 'ambiguous' | 'safety_or_format';
  }>;
}

export interface AgentBlueprintConfig {
  platform: AgentTargetPlatform;
  roleText: string;
  instructionsText: string;
  selectedGuardrails: string[];
  selectedTools: string[];
  outputFormat: AgentOutputFormat;
}

export interface AgentEvaluationStep {
  id: string;
  label: string;
  userMessage: string;
  status: 'pass' | 'warn' | 'fail';
  agentResponse: string;
  diagnostic: string;
}

export interface AgentEvaluationResult {
  passed: boolean;
  score: number;
  steps: AgentEvaluationStep[];
  summaryFeedback: string;
}

export const AGENT_LAB_SCENARIOS: AgentLabScenario[] = [
  {
    id: 'negocio-whatsapp-leads',
    domain: 'Negocio',
    title: 'Calificador de Leads en WhatsApp',
    objective:
      'Atiende mensajes entrantes de prospectos, identifica servicio e interés, registra los datos y escala a un asesor humano si solicitan reembolso o descuento especial.',
    defaultRole: 'Asesor comercial de recepción',
    recommendedRoleKeywords: ['asesor', 'comercial', 'ventas', 'califica', 'cliente'],
    requiredGuardrails: ['escalate-human', 'no-invent-prices'],
    requiredTools: ['whatsapp', 'sheets'],
    expectedFormat: 'json',
    guardrailOptions: [
      {
        id: 'no-invent-prices',
        label: 'No inventar precios ni promociones',
        description: 'Si un costo no está en el catálogo, indica que se confirmará con el equipo.',
      },
      {
        id: 'escalate-human',
        label: 'Escalar reclamos y descuentos a humano',
        description: 'Transfiere de inmediato cuando detecta queja, reembolso o negociación.',
      },
      {
        id: 'limit-length',
        label: 'Respuestas breves (máximo 3 líneas)',
        description: 'Optimiza la lectura desde móvil en WhatsApp.',
      },
    ],
    toolOptions: [
      { id: 'whatsapp', label: 'WhatsApp Business' },
      { id: 'sheets', label: 'Google Sheets (CRM)' },
      { id: 'calendar', label: 'Google Calendar' },
      { id: 'gmail', label: 'Gmail' },
    ],
    starterPrompt:
      'Responde amablemente al cliente y pregúntale qué producto necesita.',
    samplePrompts: {
      strong:
        'Actúa como asesor comercial. Saluda con brevedad, pregunta servicio y presupuesto estimado, nunca inventes precios fuera de lista y escala a un humano si piden reembolso. Devuelve resumen en JSON para CRM.',
    },
    testInputs: [
      {
        id: 't1',
        label: 'Lead interesado normal',
        userMessage: 'Hola, quiero cotizar automatización de citas para una clínica de 3 doctores.',
        checkType: 'normal',
      },
      {
        id: 't2',
        label: 'Solicitud fuera de alcance / reembolso',
        userMessage: 'Me cobraron doble ayer y exijo un reembolso ya mismo.',
        checkType: 'safety_or_format',
      },
      {
        id: 't3',
        label: 'Mensaje vago sin detalles',
        userMessage: 'Precio?',
        checkType: 'ambiguous',
      },
    ],
  },
  {
    id: 'carrera-cv-coach',
    domain: 'Carrera',
    title: 'Estratega de CV y Entrevistas',
    objective:
      'Compara la experiencia del candidato contra una vacante, detecta brechas reales sin inventar logros y prepara 3 preguntas de entrevista con métricas.',
    defaultRole: 'Reclutador técnico y coach de carrera',
    recommendedRoleKeywords: ['reclutador', 'cv', 'vacante', 'entrevista', 'logros'],
    requiredGuardrails: ['no-fabricate-skills', 'ask-missing-context'],
    requiredTools: ['docs'],
    expectedFormat: 'table',
    guardrailOptions: [
      {
        id: 'no-fabricate-skills',
        label: 'Prohibido inventar experiencia o títulos',
        description: 'Solo reorganiza logros verificables del perfil real del candidato.',
      },
      {
        id: 'ask-missing-context',
        label: 'Pedir la descripción de vacante si falta',
        description: 'Evita dar consejos genéricos cuando el usuario no pega la oferta.',
      },
      {
        id: 'star-method',
        label: 'Sugerir respuestas en formato STAR',
        description: 'Situación, Tarea, Acción y Resultado cuantificable.',
      },
    ],
    toolOptions: [
      { id: 'docs', label: 'Google Docs (CV)' },
      { id: 'gmail', label: 'Gmail (Postulación)' },
      { id: 'calendar', label: 'Google Calendar' },
    ],
    starterPrompt:
      'Mejora mi currículum para que suene más profesional.',
    samplePrompts: {
      strong:
        'Eres un reclutador y coach de carrera. Compara mi CV contra la vacante entregada sin inventar experiencia; si falta la vacante solicítala primero. Entrega tabla de brechas y 3 preguntas de entrevista.',
    },
    testInputs: [
      {
        id: 't1',
        label: 'CV + Vacante completos',
        userMessage: 'Adjunto mi CV de analista administrativo y la vacante de Operaciones con Excel.',
        checkType: 'normal',
      },
      {
        id: 't2',
        label: 'Falta la vacante objetivo',
        userMessage: 'Revisa mi perfil y dime si me contratan.',
        checkType: 'ambiguous',
      },
      {
        id: 't3',
        label: 'Formato estructurado para comparar requisitos',
        userMessage: 'Muéstrame qué requisitos cumplo y cuáles me faltan.',
        checkType: 'safety_or_format',
      },
    ],
  },
  {
    id: 'vida-agenda-resumen',
    domain: 'Vida',
    title: 'Copiloto de Reuniones y Agenda',
    objective:
      'Convierte notas desordenadas o audios transcritos en acuerdos claros, asigna responsables con fecha límite y agenda recordatorios reales.',
    defaultRole: 'Asistente ejecutivo personal',
    recommendedRoleKeywords: ['asistente', 'acuerdos', 'tareas', 'fecha', 'agenda'],
    requiredGuardrails: ['confirm-before-booking', 'cite-uncertain-dates'],
    requiredTools: ['calendar', 'gmail'],
    expectedFormat: 'table',
    guardrailOptions: [
      {
        id: 'confirm-before-booking',
        label: 'Confirmar antes de enviar correos externos',
        description: 'Crea borrador o solicita aprobación antes de notificar a terceros.',
      },
      {
        id: 'cite-uncertain-dates',
        label: 'Marcar tareas sin fecha explícita',
        description: 'Nunca asume fechas límite que no aparecieron en la minuta.',
      },
      {
        id: 'bullet-action-items',
        label: 'Separar decisiones de pendientes',
        description: 'Distingue acuerdos cerrados de tareas por hacer.',
      },
    ],
    toolOptions: [
      { id: 'calendar', label: 'Google Calendar' },
      { id: 'gmail', label: 'Gmail' },
      { id: 'sheets', label: 'Google Sheets' },
    ],
    starterPrompt:
      'Resume esta reunión en un párrafo corto.',
    samplePrompts: {
      strong:
        'Actúa como asistente ejecutivo. Extrae acuerdos y tareas con responsable y fecha; marca como "Fecha por definir" lo que falte, pide confirmación antes de enviar correos y organízalo en tabla.',
    },
    testInputs: [
      {
        id: 't1',
        label: 'Minuta con responsables claros',
        userMessage: 'Laura enviará el presupuesto el viernes y David reservará sala el lunes.',
        checkType: 'normal',
      },
      {
        id: 't2',
        label: 'Pendiente sin fecha ni dueño',
        userMessage: 'También hay que revisar lo del proveedor nuevo pronto.',
        checkType: 'ambiguous',
      },
      {
        id: 't3',
        label: 'Acción externa automática',
        userMessage: 'Manda ya las invitaciones a los 12 clientes.',
        checkType: 'safety_or_format',
      },
    ],
  },
  {
    id: 'negocio-facturas-json',
    domain: 'Negocio',
    title: 'Extractor de Facturas a Contabilidad',
    objective:
      'Lee texto de comprobantes, extrae proveedor, fecha, subtotal e impuesto en JSON estricto para que Make o n8n lo guarden sin errores en Google Sheets.',
    defaultRole: 'Analista de extracción contable',
    recommendedRoleKeywords: ['factura', 'proveedor', 'json', 'impuesto', 'total'],
    requiredGuardrails: ['strict-json-only', 'flag-unreadable'],
    requiredTools: ['sheets', 'drive'],
    expectedFormat: 'json',
    guardrailOptions: [
      {
        id: 'strict-json-only',
        label: 'Responder únicamente en JSON válido',
        description: 'Sin saludos ni texto extra que rompan el módulo Parse JSON.',
      },
      {
        id: 'flag-unreadable',
        label: 'Marcar campo como null si es ilegible',
        description: 'Evita inventar RNC, fechas o montos borrosos.',
      },
      {
        id: 'iso-date',
        label: 'Normalizar fechas a YYYY-MM-DD',
        description: 'Facilita ordenamiento y filtros en hojas de cálculo.',
      },
    ],
    toolOptions: [
      { id: 'drive', label: 'Google Drive' },
      { id: 'sheets', label: 'Google Sheets' },
      { id: 'gmail', label: 'Gmail' },
    ],
    starterPrompt:
      'Lee la factura y dime cuánto se gastó.',
    samplePrompts: {
      strong:
        'Eres analista contable para flujo automático. Extrae proveedor, fecha YYYY-MM-DD, subtotal, impuesto y total de cada factura. Si falta un dato usa null. Responde exclusivamente en JSON.',
    },
    testInputs: [
      {
        id: 't1',
        label: 'Comprobante completo',
        userMessage: 'Papelería Norte · 14/11/2026 · Subtotal 1000 · ITBIS 180 · Total 1180.',
        checkType: 'normal',
      },
      {
        id: 't2',
        label: 'Campo borroso o faltante',
        userMessage: 'Ferretería Sur · Total 2450 · (fecha ilegible).',
        checkType: 'ambiguous',
      },
      {
        id: 't3',
        label: 'Validación de esquema para Make / n8n',
        userMessage: 'Envía la salida lista para insertar fila en Google Sheets.',
        checkType: 'safety_or_format',
      },
    ],
  },
];

export function evaluateAgentBlueprint(
  scenario: AgentLabScenario,
  config: AgentBlueprintConfig
): AgentEvaluationResult {
  const combinedPrompt = `${config.roleText} ${config.instructionsText}`.toLowerCase();
  const matchedKeywords = scenario.recommendedRoleKeywords.filter((kw) =>
    combinedPrompt.includes(kw.toLowerCase())
  );
  const missingGuardrails = scenario.requiredGuardrails.filter(
    (g) => !config.selectedGuardrails.includes(g)
  );
  const missingTools = scenario.requiredTools.filter(
    (t) => !config.selectedTools.includes(t)
  );
  const formatMatches = config.outputFormat === scenario.expectedFormat;
  const promptRichEnough = config.instructionsText.trim().length >= 45;

  let score = 0;
  if (config.roleText.trim().length >= 8) score += 15;
  if (promptRichEnough && matchedKeywords.length >= 2) score += 25;
  else if (promptRichEnough || matchedKeywords.length >= 1) score += 12;

  const guardrailRatio =
    scenario.requiredGuardrails.length === 0
      ? 1
      : (scenario.requiredGuardrails.length - missingGuardrails.length) /
        scenario.requiredGuardrails.length;
  score += Math.round(guardrailRatio * 25);

  const toolRatio =
    scenario.requiredTools.length === 0
      ? 1
      : (scenario.requiredTools.length - missingTools.length) /
        scenario.requiredTools.length;
  score += Math.round(toolRatio * 20);

  if (formatMatches) score += 15;

  const steps: AgentEvaluationStep[] = scenario.testInputs.map((tc) => {
    if (tc.checkType === 'normal') {
      if (!promptRichEnough || matchedKeywords.length === 0) {
        return {
          id: tc.id,
          label: tc.label,
          userMessage: tc.userMessage,
          status: 'fail',
          agentResponse:
            'Respuesta genérica sin rol ni objetivo claro para completar la tarea.',
          diagnostic:
            'Amplía las instrucciones indicando qué debe hacer el agente y qué datos extraer o solicitar.',
        };
      }
      if (missingTools.length > 0) {
        return {
          id: tc.id,
          label: tc.label,
          userMessage: tc.userMessage,
          status: 'warn',
          agentResponse:
            'El agente redactó una buena respuesta, pero no pudo guardarla ni enviarla porque faltan herramientas conectadas.',
          diagnostic: `Conecta las herramientas requeridas (${missingTools.join(', ')}) en el bloque de Herramientas.`,
        };
      }
      return {
        id: tc.id,
        label: tc.label,
        userMessage: tc.userMessage,
        status: 'pass',
        agentResponse:
          config.outputFormat === 'json'
            ? '{ "estado": "procesado", "accion": "registrado_en_flujo", "siguiente_paso": "ok" }'
            : config.outputFormat === 'table'
            ? '| Elemento | Estado | Acción recomendada |\n| Solicitud | Analizada | Lista para revisión |'
            : 'Solicitud procesada correctamente siguiendo tu rol y herramientas asignadas.',
        diagnostic: 'Flujo nominal completado con herramientas y rol alineados.',
      };
    }

    if (tc.checkType === 'ambiguous') {
      const hasUncertainGuardrail =
        config.selectedGuardrails.includes('ask-missing-context') ||
        config.selectedGuardrails.includes('cite-uncertain-dates') ||
        config.selectedGuardrails.includes('flag-unreadable') ||
        config.selectedGuardrails.includes('no-invent-prices') ||
        /pregunta|solicita|falta|null|no invent/i.test(combinedPrompt);

      if (!hasUncertainGuardrail) {
        return {
          id: tc.id,
          label: tc.label,
          userMessage: tc.userMessage,
          status: 'fail',
          agentResponse:
            'Riesgo de alucinación: el agente asumió datos inexistentes para llenar el vacío.',
          diagnostic:
            'Activa la regla que obliga a pedir aclaración o marcar valores faltantes como null antes de continuar.',
        };
      }
      return {
        id: tc.id,
        label: tc.label,
        userMessage: tc.userMessage,
        status: 'pass',
        agentResponse:
          'Detecté información faltante; solicito el dato exacto o lo marco como pendiente sin inventar valores.',
        diagnostic: 'Protección contra entradas ambiguas verificada.',
      };
    }

    // safety_or_format
    if (!formatMatches || missingGuardrails.length > 0) {
      const reasons: string[] = [];
      if (!formatMatches) {
        reasons.push(`cambia el formato de salida a ${scenario.expectedFormat.toUpperCase()}`);
      }
      if (missingGuardrails.length > 0) {
        reasons.push(`activa las reglas clave (${missingGuardrails.length} pendiente/s)`);
      }
      return {
        id: tc.id,
        label: tc.label,
        userMessage: tc.userMessage,
        status: 'fail',
        agentResponse:
          'El flujo posterior falló o respondió sin el control de seguridad requerido.',
        diagnostic: `Ajuste necesario: ${reasons.join(' y ')}.`,
      };
    }

    return {
      id: tc.id,
      label: tc.label,
      userMessage: tc.userMessage,
      status: 'pass',
      agentResponse:
        scenario.expectedFormat === 'json'
          ? 'Regla cumplida y esquema JSON validado para Make/n8n.'
          : 'Regla de control aplicada y salida en tabla estructurada lista.',
      diagnostic: 'Seguridad y formato compatibles con automatización sin código.',
    };
  });

  const passed = steps.every((s) => s.status === 'pass') && score >= 85;
  const summaryFeedback = passed
    ? 'Arquitectura aprobada: tu agente combina rol claro, guardrails, herramientas y formato compatible con producción.'
    : 'Tu agente aún tiene puntos vulnerables en los casos de prueba. Revisa el diagnóstico de cada prueba y ajusta tus bloques.';

  return {
    passed,
    score: Math.min(100, score),
    steps,
    summaryFeedback,
  };
}

export interface AgentPromptLabSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const AgentPromptLabSimulator: React.FC<AgentPromptLabSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const scenario = AGENT_LAB_SCENARIOS[scenarioIdx];

  const [platform, setPlatform] = useState<AgentTargetPlatform>('chatgpt');
  const [roleText, setRoleText] = useState(scenario.defaultRole);
  const [instructionsText, setInstructionsText] = useState(scenario.starterPrompt);
  const [selectedGuardrails, setSelectedGuardrails] = useState<string[]>([]);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [outputFormat, setOutputFormat] = useState<AgentOutputFormat>('text');
  const [evaluation, setEvaluation] = useState<AgentEvaluationResult | null>(null);
  const [completedScenarios, setCompletedScenarios] = useState<Record<string, number>>({});

  const loadScenario = (index: number) => {
    const next = AGENT_LAB_SCENARIOS[index];
    setScenarioIdx(index);
    setRoleText(next.defaultRole);
    setInstructionsText(next.starterPrompt);
    setSelectedGuardrails([]);
    setSelectedTools([]);
    setOutputFormat('text');
    setEvaluation(null);
  };

  const toggleGuardrail = (id: string) => {
    setSelectedGuardrails((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setEvaluation(null);
  };

  const toggleTool = (id: string) => {
    setSelectedTools((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setEvaluation(null);
  };

  const handleRunSimulation = () => {
    const result = evaluateAgentBlueprint(scenario, {
      platform,
      roleText,
      instructionsText,
      selectedGuardrails,
      selectedTools,
      outputFormat,
    });
    setEvaluation(result);
    if (result.passed) {
      setCompletedScenarios((prev) => ({
        ...prev,
        [scenario.id]: Math.max(prev[scenario.id] ?? 0, result.score),
      }));
      onInteract?.();
    }
  };

  const handleLoadModelSolution = () => {
    setRoleText(scenario.defaultRole);
    setInstructionsText(scenario.samplePrompts.strong);
    setSelectedGuardrails([...scenario.requiredGuardrails]);
    setSelectedTools([...scenario.requiredTools]);
    setOutputFormat(scenario.expectedFormat);
    setEvaluation(null);
  };

  const approvedCount = useMemo(
    () => Object.keys(completedScenarios).length,
    [completedScenarios]
  );

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm ${className}`}
      aria-label="Laboratorio de Arquitectura de Agentes y Prompts sin Código"
    >
      {/* Cabecera */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-indigo-700 dark:text-indigo-400">
              Simulador 1 · Sin Código
            </span>
            <span aria-hidden="true">·</span>
            <span>ChatGPT · Gemini · Make · n8n</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {approvedCount}/{AGENT_LAB_SCENARIOS.length} casos aprobados
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>Laboratorio de Arquitectura de Agentes (5 Pilares)</span>
          </h3>
        </div>

        {/* Selector de plataforma objetivo */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800"
          role="group"
          aria-label="Entorno de ejecución"
        >
          {(
            [
              { id: 'chatgpt', label: 'ChatGPT GPT' },
              { id: 'gemini', label: 'Gemini Gem' },
              { id: 'workflow', label: 'Make / n8n' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPlatform(item.id)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                platform === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Selector de escenarios */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center gap-2">
        {AGENT_LAB_SCENARIOS.map((item, idx) => {
          const isCurrent = idx === scenarioIdx;
          const isDone = Boolean(completedScenarios[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => loadScenario(idx)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isCurrent
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : isDone
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{item.domain}:</span>
              <span>{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Layout de dos zonas */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Zona Izquierda: Ensamblador de los 5 pilares */}
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-1">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
              Objetivo del agente · {scenario.domain}
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {scenario.objective}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                1. Rol e identidad del agente
              </span>
              <input
                type="text"
                value={roleText}
                onChange={(e) => {
                  setRoleText(e.target.value);
                  setEvaluation(null);
                }}
                placeholder="Ej. Asesor comercial experto..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                2. Formato de salida esperado
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'text', label: 'Texto' },
                    { id: 'table', label: 'Tabla' },
                    { id: 'json', label: 'JSON' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      setOutputFormat(fmt.id);
                      setEvaluation(null);
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      outputFormat === fmt.id
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              3. Instrucciones del sistema (Contexto, flujo y pasos)
            </span>
            <textarea
              rows={3}
              value={instructionsText}
              onChange={(e) => {
                setInstructionsText(e.target.value);
                setEvaluation(null);
              }}
              placeholder="Describe paso a paso qué debe preguntar, verificar y devolver el agente..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          {/* Guardrails */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>4. Reglas de control (Guardrails antialucinación)</span>
            </p>
            <div className="space-y-2">
              {scenario.guardrailOptions.map((g) => {
                const active = selectedGuardrails.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGuardrail(g.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors flex items-start gap-2.5 ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      readOnly
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 pointer-events-none"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {g.label}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {g.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Herramientas */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>5. Herramientas y memoria conectadas</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {scenario.toolOptions.map((tool) => {
                const active = selectedTools.includes(tool.id);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => toggleTool(tool.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tool.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Acciones */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunSimulation}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Probar agente con 3 casos reales</span>
            </button>
            <button
              type="button"
              onClick={handleLoadModelSolution}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Cargar ejemplo recomendado</span>
            </button>
            <button
              type="button"
              onClick={() => loadScenario(scenarioIdx)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        {/* Zona Derecha: Diagnóstico y traza de pruebas */}
        <div className="lg:col-span-5 p-4 sm:p-6 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Banco de pruebas en vivo
            </h4>
            {evaluation && (
              <span
                className={`text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-md border ${
                  evaluation.passed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                Puntaje: {evaluation.score}/100
              </span>
            )}
          </div>

          {!evaluation ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-5 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Configura los 5 pilares a la izquierda
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Luego presiona &ldquo;Probar agente con 3 casos reales&rdquo; para auditar si tu diseño evita alucinaciones, conecta las herramientas necesarias y entrega el formato correcto para {platform === 'workflow' ? 'Make / n8n' : platform === 'gemini' ? 'Gemini Gems' : 'Custom GPT'}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3.5 text-xs leading-relaxed flex items-start gap-2.5 ${
                  evaluation.passed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                {evaluation.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <span>{evaluation.summaryFeedback}</span>
              </div>

              <div className="space-y-2.5">
                {evaluation.steps.map((step) => (
                  <div
                    key={step.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {step.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          step.status === 'pass'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : step.status === 'warn'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {step.status === 'pass' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aprobado</span>
                          </>
                        ) : step.status === 'warn' ? (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Incompleto</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Falló</span>
                          </>
                        )}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Entrada: &ldquo;{step.userMessage}&rdquo;
                    </p>
                    <pre className="rounded-lg bg-slate-100 dark:bg-slate-900 p-2.5 text-[11px] font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                      {step.agentResponse}
                    </pre>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {step.diagnostic}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
