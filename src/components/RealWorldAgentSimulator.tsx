import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  DollarSign,
  Play,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  XCircle,
} from 'lucide-react';

export interface RealWorldScenario {
  id: string;
  domain: 'Negocio' | 'Carrera' | 'Vida';
  title: string;
  stackLabel: string;
  context: string;
  minConfidence: number;
  maxConfidence: number;
  requireHumanEscalation: boolean;
  requireSchemaValidation: boolean;
  requirePreFilter: boolean;
  weeklyHoursSavedBase: number;
  monthlyOpsEstimate: number;
}

export interface RealWorldAgentControls {
  confidenceThreshold: number; // 0.50 to 0.95
  humanInTheLoop: boolean;
  schemaValidation: boolean;
  preFilterNoise: boolean;
}

export interface RealWorldAuditResult {
  readyForProduction: boolean;
  readinessScore: number;
  estimatedMonthlyCostUsd: number;
  weeklyHoursSaved: number;
  stressTests: Array<{
    name: string;
    outcome: 'ok' | 'risk';
    detail: string;
  }>;
  recommendation: string;
}

export const REAL_WORLD_SCENARIOS: RealWorldScenario[] = [
  {
    id: 'rw-whatsapp-crm',
    domain: 'Negocio',
    title: 'Recepcionista WhatsApp + Calificador CRM',
    stackLabel: 'WhatsApp · Make · ChatGPT · Google Sheets',
    context:
      'Atiende 180 prospectos al mes, responde preguntas frecuentes usando tu catálogo real, guarda datos en Sheets y escala reclamos o cotizaciones complejas a un vendedor.',
    minConfidence: 0.8,
    maxConfidence: 0.95,
    requireHumanEscalation: true,
    requireSchemaValidation: true,
    requirePreFilter: true,
    weeklyHoursSavedBase: 9,
    monthlyOpsEstimate: 450,
  },
  {
    id: 'rw-facturas-contabilidad',
    domain: 'Negocio',
    title: 'Digitalizador de Facturas a Contabilidad',
    stackLabel: 'Google Drive · n8n · Gemini · Sheets',
    context:
      'Lee comprobantes PDF o fotos subidas a Drive, extrae proveedor, fecha, ITBIS y total en JSON estricto, y alerta si el monto es ilegible.',
    minConfidence: 0.85,
    maxConfidence: 0.98,
    requireHumanEscalation: true,
    requireSchemaValidation: true,
    requirePreFilter: false,
    weeklyHoursSavedBase: 6,
    monthlyOpsEstimate: 220,
  },
  {
    id: 'rw-radar-carrera',
    domain: 'Carrera',
    title: 'Radar de Vacantes y Coach ATS',
    stackLabel: 'Email / RSS · n8n · ChatGPT · Notion / Docs',
    context:
      'Evalúa ofertas laborales diarias contra tu perfil real, filtra vacantes con afinidad ≥ 80% y prepara borrador de carta de presentación sin inventar logros.',
    minConfidence: 0.75,
    maxConfidence: 0.92,
    requireHumanEscalation: true,
    requireSchemaValidation: false,
    requirePreFilter: true,
    weeklyHoursSavedBase: 5,
    monthlyOpsEstimate: 300,
  },
  {
    id: 'rw-briefing-vida',
    domain: 'Vida',
    title: 'Briefing Ejecutivo Matutino y Minutas',
    stackLabel: 'Calendar · Make · Gemini · Telegram / Gmail',
    context:
      'Cada mañana resume tus reuniones del día, convierte audios de reuniones en acuerdos con responsable y guarda borradores de correo sin enviar a terceros sin confirmación.',
    minConfidence: 0.78,
    maxConfidence: 0.95,
    requireHumanEscalation: true,
    requireSchemaValidation: false,
    requirePreFilter: true,
    weeklyHoursSavedBase: 4.5,
    monthlyOpsEstimate: 160,
  },
];

export function evaluateRealWorldAgent(
  scenario: RealWorldScenario,
  controls: RealWorldAgentControls
): RealWorldAuditResult {
  const confidenceOk =
    controls.confidenceThreshold >= scenario.minConfidence &&
    controls.confidenceThreshold <= scenario.maxConfidence;
  const humanOk = !scenario.requireHumanEscalation || controls.humanInTheLoop;
  const schemaOk = !scenario.requireSchemaValidation || controls.schemaValidation;
  const filterOk = !scenario.requirePreFilter || controls.preFilterNoise;

  let score = 20;
  if (confidenceOk) score += 25;
  if (humanOk) score += 25;
  if (schemaOk) score += 15;
  if (filterOk) score += 15;

  const baseCost = scenario.monthlyOpsEstimate * (controls.preFilterNoise ? 0.008 : 0.024);
  const estimatedMonthlyCostUsd = Number(baseCost.toFixed(2));
  const weeklyHoursSaved = Number(
    (scenario.weeklyHoursSavedBase * (score / 100)).toFixed(1)
  );

  const stressTests = [
    {
      name: 'Caso 1 · Flujo estándar en horario laboral',
      outcome: 'ok' as const,
      detail: `Operación completada en ${scenario.stackLabel} ahorrando ~${weeklyHoursSaved} h/semana.`,
    },
    {
      name: 'Caso 2 · Mensaje ambiguo o dato incompleto',
      outcome: confidenceOk && humanOk ? ('ok' as const) : ('risk' as const),
      detail:
        confidenceOk && humanOk
          ? `Al caer debajo de ${Math.round(controls.confidenceThreshold * 100)}%, el agente pausa y solicita revisión humana.`
          : 'Riesgo de respuesta incorrecta: sube el umbral de confianza y activa Human-in-the-Loop.',
    },
    {
      name: 'Caso 3 · Consistencia de datos y costo mensual',
      outcome: schemaOk && filterOk ? ('ok' as const) : ('risk' as const),
      detail:
        schemaOk && filterOk
          ? `Validación activa · Gasto estimado controlado en ~$${estimatedMonthlyCostUsd} USD/mes.`
          : 'Activa validación de esquema y pre-filtro de ruido para evitar fallos en Sheets/CRM o consumo innecesario.',
    },
  ];

  const readyForProduction = score >= 85;
  const recommendation = readyForProduction
    ? 'Configuración lista para operar en el mundo real con riesgo mínimo y ROI positivo.'
    : 'Ajusta el umbral de confianza y las salvaguardas marcadas antes de activar este agente con clientes o datos reales.';

  return {
    readyForProduction,
    readinessScore: Math.min(100, score),
    estimatedMonthlyCostUsd,
    weeklyHoursSaved,
    stressTests,
    recommendation,
  };
}

export interface RealWorldAgentSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const RealWorldAgentSimulator: React.FC<RealWorldAgentSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const scenario = REAL_WORLD_SCENARIOS[activeIdx];

  const [controls, setControls] = useState<RealWorldAgentControls>({
    confidenceThreshold: 0.65,
    humanInTheLoop: false,
    schemaValidation: false,
    preFilterNoise: false,
  });
  const [auditResult, setAuditResult] = useState<RealWorldAuditResult | null>(null);
  const [approvedIds, setApprovedIds] = useState<string[]>([]);

  const handleSelectScenario = (idx: number) => {
    setActiveIdx(idx);
    setControls({
      confidenceThreshold: 0.65,
      humanInTheLoop: false,
      schemaValidation: false,
      preFilterNoise: false,
    });
    setAuditResult(null);
  };

  const handleRunStressTest = () => {
    const res = evaluateRealWorldAgent(scenario, controls);
    setAuditResult(res);
    if (res.readyForProduction) {
      setApprovedIds((prev) =>
        prev.includes(scenario.id) ? prev : [...prev, scenario.id]
      );
      onInteract?.();
    }
  };

  const approvedCount = useMemo(() => approvedIds.length, [approvedIds]);

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm ${className}`}
      aria-label="Simulador de Agentes de IA en el Mundo Real"
    >
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Simulador 4 · Mundo Real
            </span>
            <span aria-hidden="true">·</span>
            <span>Negocio · Carrera · Vida</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {approvedCount}/{REAL_WORLD_SCENARIOS.length} despliegues aprobados
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Simulador Operativo: ROI, Confianza y Escalado Humano</span>
          </h3>
        </div>
      </div>

      {/* Selector de escenario */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
        {REAL_WORLD_SCENARIOS.map((sc, idx) => {
          const current = idx === activeIdx;
          const ok = approvedIds.includes(sc.id);
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleSelectScenario(idx)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                current
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : ok
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              {sc.domain}: {sc.title}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Panel de calibración */}
        <div className="lg:col-span-6 p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-1.5">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Stack recomendado: {scenario.stackLabel}
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {scenario.context}
            </p>
          </div>

          {/* Slider umbral de confianza */}
          <label className="block space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
              <span>Umbral mínimo de confianza IA para responder solo</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {Math.round(controls.confidenceThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={1}
              value={Math.round(controls.confidenceThreshold * 100)}
              onChange={(e) => {
                setControls((prev) => ({
                  ...prev,
                  confidenceThreshold: Number(e.target.value) / 100,
                }));
                setAuditResult(null);
              }}
              className="w-full accent-emerald-600"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Recomendado para este caso: {Math.round(scenario.minConfidence * 100)}% –{' '}
              {Math.round(scenario.maxConfidence * 100)}%
            </p>
          </label>

          {/* Switches operativos */}
          <div className="space-y-2.5">
            {[
              {
                key: 'humanInTheLoop' as const,
                label: 'Activar Human-in-the-Loop (escalado humano ante duda)',
                icon: UserCheck,
              },
              {
                key: 'schemaValidation' as const,
                label: 'Validar formato JSON y campos obligatorios antes de guardar',
                icon: ShieldAlert,
              },
              {
                key: 'preFilterNoise' as const,
                label: 'Pre-filtrar mensajes vacíos / spam antes de llamar a ChatGPT/Gemini',
                icon: DollarSign,
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = controls[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setControls((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                    setAuditResult(null);
                  }}
                  className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    readOnly
                    className="rounded border-slate-300 text-emerald-600 pointer-events-none"
                  />
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRunStressTest}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Simular despliegue en producción</span>
          </button>
        </div>

        {/* Resultados y métricas */}
        <div className="lg:col-span-6 p-4 sm:p-6 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
          {!auditResult ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Calibra las salvaguardas y ejecuta la prueba
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mediremos el ahorro semanal estimado, el costo operativo mensual y la resistencia frente a mensajes ambiguos.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Preparación</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {auditResult.readinessScore}/100
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    <span>Ahorro</span>
                  </p>
                  <p className="text-lg font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {auditResult.weeklyHoursSaved} h/sem
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Costo est.</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    ${auditResult.estimatedMonthlyCostUsd}
                  </p>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 text-xs font-medium flex items-start gap-2 ${
                  auditResult.readyForProduction
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                {auditResult.readyForProduction ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>{auditResult.recommendation}</span>
              </div>

              <div className="space-y-2">
                {auditResult.stressTests.map((st) => (
                  <div
                    key={st.name}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-100">
                      <span>{st.name}</span>
                      {st.outcome === 'ok' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Estable</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Vulnerable</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{st.detail}</p>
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
