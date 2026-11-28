import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Flag,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

export interface CapstoneBlueprintInput {
  projectName: string;
  domain: 'Negocio' | 'Carrera' | 'Vida';
  triggerType: 'webhook' | 'gmail' | 'whatsapp' | 'drive' | 'cron';
  aiEngine: 'chatgpt-gpt' | 'gemini-gem' | 'chatgpt-api' | 'gemini-api';
  orchestrator: 'make' | 'n8n' | 'direct';
  memoryStore: 'sheets' | 'notion' | 'none';
  safeguards: string[];
  targetWeeklyMinutesSaved: number;
}

export interface CapstoneAuditResult {
  approved: boolean;
  score: number;
  findings: Array<{ layer: string; passed: boolean; note: string }>;
  blueprintText: string;
}

const REQUIRED_SAFEGUARDS = ['anti-loop', 'human-escalation', 'cost-cap', 'fallback-error'];

export function auditCapstoneProject(input: CapstoneBlueprintInput): CapstoneAuditResult {
  const nameOk = input.projectName.trim().length >= 5;
  const orchestratorOk =
    !(
      (input.triggerType === 'webhook' ||
        input.triggerType === 'drive' ||
        input.triggerType === 'cron') &&
      input.orchestrator === 'direct'
    );
  const memoryOk =
    !(input.domain === 'Negocio' && input.memoryStore === 'none');
  const safeguardsCount = REQUIRED_SAFEGUARDS.filter((s) =>
    input.safeguards.includes(s)
  ).length;
  const safeguardsOk = safeguardsCount >= 3;
  const antiLoopOk =
    input.triggerType !== 'gmail' || input.safeguards.includes('anti-loop');

  const findings = [
    {
      layer: '1. Definición y dominio',
      passed: nameOk,
      note: nameOk
        ? `Proyecto "${input.projectName.trim()}" enfocado en ${input.domain}.`
        : 'Asigna un nombre claro de al menos 5 caracteres al proyecto.',
    },
    {
      layer: '2. Compatibilidad Trigger ↔ Orquestador',
      passed: orchestratorOk,
      note: orchestratorOk
        ? `Disparador ${input.triggerType} orquestado correctamente vía ${input.orchestrator.toUpperCase()}.`
        : 'Webhooks, Drive o Cron requieren un orquestador visual como Make o n8n.',
    },
    {
      layer: '3. Memoria y trazabilidad',
      passed: memoryOk,
      note: memoryOk
        ? `Almacenamiento configurado (${input.memoryStore === 'none' ? 'sesión directa' : input.memoryStore}).`
        : 'Un agente de Negocio necesita memoria persistente (Google Sheets o Notion/CRM).',
    },
    {
      layer: '4. Seguridad, anti-bucles y costos',
      passed: safeguardsOk && antiLoopOk,
      note:
        safeguardsOk && antiLoopOk
          ? `${safeguardsCount}/4 salvaguardas críticas activas.`
          : !antiLoopOk
          ? 'Disparador Gmail requiere obligatoriamente filtro anti-bucles para no responderse a sí mismo.'
          : 'Activa al menos 3 salvaguardas de seguridad y control de costos.',
    },
  ];

  const passedLayers = findings.filter((f) => f.passed).length;
  const score = Math.round((passedLayers / findings.length) * 80 + (safeguardsCount / 4) * 20);
  const approved = findings.every((f) => f.passed) && score >= 85;

  const blueprintText = [
    `PROYECTO FINAL DB ACADEMY — AGENTES DE IA SIN CÓDIGO`,
    `Nombre: ${input.projectName.trim() || 'Sin título'}`,
    `Dominio: ${input.domain}`,
    `Disparador: ${input.triggerType} | Orquestador: ${input.orchestrator} | IA: ${input.aiEngine}`,
    `Memoria: ${input.memoryStore} | Ahorro meta: ${input.targetWeeklyMinutesSaved} min/semana`,
    `Salvaguardas activas: ${input.safeguards.join(', ') || 'Ninguna'}`,
    `Puntaje de Auditoría: ${score}/100 (${approved ? 'LISTO PARA LANZAMIENTO' : 'REQUIERE AJUSTES'})`,
  ].join('\n');

  return {
    approved,
    score,
    findings,
    blueprintText,
  };
}

export interface CapstoneAgentArchitectSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const CapstoneAgentArchitectSimulator: React.FC<CapstoneAgentArchitectSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [form, setForm] = useState<CapstoneBlueprintInput>({
    projectName: 'Asistente de Cotizaciones y Seguimiento',
    domain: 'Negocio',
    triggerType: 'whatsapp',
    aiEngine: 'chatgpt-api',
    orchestrator: 'make',
    memoryStore: 'sheets',
    safeguards: ['human-escalation', 'cost-cap'],
    targetWeeklyMinutesSaved: 240,
  });

  const [audit, setAudit] = useState<CapstoneAuditResult | null>(null);
  const [copied, setCopied] = useState(false);

  const toggleSafeguard = (id: string) => {
    setForm((prev) => ({
      ...prev,
      safeguards: prev.safeguards.includes(id)
        ? prev.safeguards.filter((s) => s !== id)
        : [...prev.safeguards, id],
    }));
    setAudit(null);
  };

  const handleAudit = () => {
    const result = auditCapstoneProject(form);
    setAudit(result);
    if (result.approved) {
      onInteract?.();
    }
  };

  const handleCopyBlueprint = async () => {
    if (!audit) return;
    try {
      await navigator.clipboard.writeText(audit.blueprintText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const safeguardLabels = useMemo(
    () => [
      { id: 'anti-loop', label: 'Filtro anti-bucles (excluir remitente propio)' },
      { id: 'human-escalation', label: 'Human-in-the-Loop / Escalado ante duda' },
      { id: 'cost-cap', label: 'Tope mensual de gasto en tokens y operaciones' },
      { id: 'fallback-error', label: 'Ruta de respaldo ante error de JSON o red' },
    ],
    []
  );

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm ${className}`}
      aria-label="Simulador Integrador de Proyecto Final"
    >
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              Simulador 5 · Proyecto Final Integrador
            </span>
            <span aria-hidden="true">·</span>
            <span>Auditoría de 6 capas antes de lanzar</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Flag className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Arquitecto de Proyecto Final y Ficha de Lanzamiento</span>
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nombre de tu agente final
              </span>
              <input
                type="text"
                value={form.projectName}
                onChange={(e) => {
                  setForm((p) => ({ ...p, projectName: e.target.value }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Área de impacto
              </span>
              <select
                value={form.domain}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    domain: e.target.value as CapstoneBlueprintInput['domain'],
                  }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="Negocio">Negocio (Ventas / Soporte / Finanzas)</option>
                <option value="Carrera">Carrera (CV / Vacantes / Entrevistas)</option>
                <option value="Vida">Vida (Agenda / Minutas / Estudio)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Disparador inicial
              </span>
              <select
                value={form.triggerType}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    triggerType: e.target.value as CapstoneBlueprintInput['triggerType'],
                  }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="whatsapp">WhatsApp Business</option>
                <option value="webhook">Webhook (Formulario Web)</option>
                <option value="gmail">Correo entrante (Gmail)</option>
                <option value="drive">Nuevo archivo en Google Drive</option>
                <option value="cron">Horario programado (Cron)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Orquestador sin código
              </span>
              <select
                value={form.orchestrator}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    orchestrator: e.target.value as CapstoneBlueprintInput['orchestrator'],
                  }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="make">Make (Escenarios visuales)</option>
                <option value="n8n">n8n (Flujos por nodos)</option>
                <option value="direct">Asistente directo (GPT / Gem sin flujo)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Motor de Inteligencia Artificial
              </span>
              <select
                value={form.aiEngine}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    aiEngine: e.target.value as CapstoneBlueprintInput['aiEngine'],
                  }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="chatgpt-api">ChatGPT en flujo (JSON estricto)</option>
                <option value="gemini-api">Gemini en flujo (Contexto amplio)</option>
                <option value="chatgpt-gpt">ChatGPT Custom GPT</option>
                <option value="gemini-gem">Gemini Gem (Workspace)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Memoria persistente
              </span>
              <select
                value={form.memoryStore}
                onChange={(e) => {
                  setForm((p) => ({
                    ...p,
                    memoryStore: e.target.value as CapstoneBlueprintInput['memoryStore'],
                  }));
                  setAudit(null);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="sheets">Google Sheets (Registro / CRM)</option>
                <option value="notion">Notion / Airtable</option>
                <option value="none">Sin memoria externa</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Capas obligatorias de seguridad y control</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {safeguardLabels.map((item) => {
                const active = form.safeguards.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSafeguard(item.id)}
                    className={`text-left rounded-lg border px-3 py-2 text-xs font-medium flex items-center gap-2 transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-50/70 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      readOnly
                      className="rounded border-slate-300 text-amber-600 pointer-events-none"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAudit}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Auditar arquitectura final</span>
          </button>
        </div>

        <div className="lg:col-span-5 p-4 sm:p-6 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
          {!audit ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Diseña tu solución final a la izquierda
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Al auditar verificaremos coherencia técnica entre disparador, orquestador, memoria y guardrails, y generaremos la Ficha Técnica lista para tu entrega final.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Resultado de auditoría
                </span>
                <span
                  className={`text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-md border ${
                    audit.approved
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {audit.score}/100 · {audit.approved ? 'Aprobado' : 'Ajustar'}
                </span>
              </div>

              <div className="space-y-2">
                {audit.findings.map((f) => (
                  <div
                    key={f.layer}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 text-xs space-y-0.5"
                  >
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      {f.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      )}
                      <span>{f.layer}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{f.note}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ficha técnica generada:
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyBlueprint}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>Copiar ficha</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] font-mono whitespace-pre-wrap break-words">
                  {audit.blueprintText}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
