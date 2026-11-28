import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  HelpCircle,
  Play,
  RotateCcw,
  Trophy,
  Workflow,
  XCircle,
} from 'lucide-react';

export interface WorkflowChallengeOption {
  id: string;
  label: string;
}

export interface WorkflowChallengeItem {
  id: number;
  domain: 'Negocio' | 'Carrera' | 'Vida';
  platformLabel: 'Make' | 'n8n' | 'Make / n8n';
  title: string;
  prompt: string;
  hint: string;
  maxPoints: number;
  triggerOptions: WorkflowChallengeOption[];
  logicOptions: WorkflowChallengeOption[];
  aiOptions: WorkflowChallengeOption[];
  actionOptions: WorkflowChallengeOption[];
  expected: {
    triggerId: string;
    logicId: string;
    aiId: string;
    actionId: string;
  };
  sampleTrace: {
    inputPayload: string;
    aiOutput: string;
    finalActionResult: string;
  };
}

export interface WorkflowSelection {
  triggerId: string;
  logicId: string;
  aiId: string;
  actionId: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  nodeResults: Array<{
    stage: string;
    passed: boolean;
    message: string;
  }>;
  feedback: string;
}

export const NOCODE_WORKFLOW_CHALLENGES: WorkflowChallengeItem[] = [
  {
    id: 1,
    domain: 'Negocio',
    platformLabel: 'Make',
    title: 'Captura y resumen de leads desde formulario web',
    prompt:
      'Cuando alguien envía tu formulario de contacto, filtra mensajes vacíos, pídele a ChatGPT clasificar urgencia en JSON y registra el lead en Google Sheets.',
    hint: 'Necesitas un Webhook como disparador, filtro de mensaje no vacío, ChatGPT en JSON y Google Sheets como destino.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'webhook', label: 'Webhook (Formulario Web)' },
      { id: 'cron-daily', label: 'Programador diario (8:00 AM)' },
      { id: 'drive-pdf', label: 'Nuevo PDF en Drive' },
    ],
    logicOptions: [
      { id: 'filter-not-empty', label: 'Filtro: Mensaje no vacío' },
      { id: 'no-filter', label: 'Sin filtro (dejar pasar todo)' },
      { id: 'split-pages', label: 'Dividir PDF por páginas' },
    ],
    aiOptions: [
      { id: 'chatgpt-json', label: 'ChatGPT · Clasificar + JSON' },
      { id: 'gemini-poem', label: 'Gemini · Redactar saludo largo' },
      { id: 'chatgpt-raw', label: 'ChatGPT · Texto libre sin formato' },
    ],
    actionOptions: [
      { id: 'sheets-add', label: 'Google Sheets · Agregar fila CRM' },
      { id: 'calendar-book', label: 'Google Calendar · Crear cita ciega' },
      { id: 'delete-row', label: 'Borrar registro' },
    ],
    expected: {
      triggerId: 'webhook',
      logicId: 'filter-not-empty',
      aiId: 'chatgpt-json',
      actionId: 'sheets-add',
    },
    sampleTrace: {
      inputPayload: '{ "nombre": "Carla", "mensaje": "Cotizar 20 licencias esta semana" }',
      aiOutput: '{ "prioridad": "Alta", "resumen": "Compra corporativa 20 licencias" }',
      finalActionResult: 'Fila #142 creada en CRM_Leads con Prioridad = Alta.',
    },
  },
  {
    id: 2,
    domain: 'Negocio',
    platformLabel: 'n8n',
    title: 'Detección de correos urgentes de soporte',
    prompt:
      'Vigila correos entrantes de Gmail, analiza el sentimiento con Gemini, deja pasar solo los urgentes con un nodo IF y notifica al equipo por WhatsApp/Slack.',
    hint: 'Disparador Gmail -> Nodo IA Gemini (Sentimiento/Urgencia) + Filtro IF urgencia = Alta -> Alerta inmediata.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'gmail-new', label: 'Gmail · Nuevo correo entrante' },
      { id: 'webhook', label: 'Webhook de pagos' },
      { id: 'cron-weekly', label: 'Resumen semanal' },
    ],
    logicOptions: [
      { id: 'if-urgent', label: 'Nodo IF: Urgencia = Alta' },
      { id: 'if-all-spam', label: 'Filtro: Solo boletines' },
      { id: 'delay-7d', label: 'Esperar 7 días' },
    ],
    aiOptions: [
      { id: 'gemini-sentiment', label: 'Gemini · Evaluar urgencia' },
      { id: 'chatgpt-translate', label: 'ChatGPT · Traducir al francés' },
      { id: 'none', label: 'Sin análisis IA' },
    ],
    actionOptions: [
      { id: 'notify-team', label: 'WhatsApp / Slack · Alerta soporte' },
      { id: 'sheets-archive', label: 'Archivar sin avisar' },
      { id: 'calendar-delete', label: 'Cancelar reuniones' },
    ],
    expected: {
      triggerId: 'gmail-new',
      logicId: 'if-urgent',
      aiId: 'gemini-sentiment',
      actionId: 'notify-team',
    },
    sampleTrace: {
      inputPayload: 'Asunto: "Facturación caída en portal" · Remitente: cliente VIP',
      aiOutput: '{ "urgencia": "Alta", "categoria": "Falla técnica" }',
      finalActionResult: 'Alerta enviada al canal #soporte-prioritario en 1.8 s.',
    },
  },
  {
    id: 3,
    domain: 'Negocio',
    platformLabel: 'Make / n8n',
    title: 'Asistente de WhatsApp con memoria en Google Sheets',
    prompt:
      'Al recibir un mensaje de WhatsApp, busca primero los últimos mensajes del teléfono en Google Sheets, pásalos a ChatGPT y envía una respuesta contextual.',
    hint: 'La clave aquí es el nodo intermedio de búsqueda de historial (Lookup en Sheets) antes de responder.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'whatsapp-msg', label: 'WhatsApp · Mensaje entrante' },
      { id: 'cron-daily', label: 'Reloj 9:00 AM' },
      { id: 'drive-file', label: 'Archivo subido a Drive' },
    ],
    logicOptions: [
      { id: 'lookup-memory', label: 'Sheets · Buscar historial por teléfono' },
      { id: 'overwrite-all', label: 'Borrar conversación previa' },
      { id: 'no-memory', label: 'Responder sin historial' },
    ],
    aiOptions: [
      { id: 'chatgpt-context', label: 'ChatGPT · Respuesta con memoria' },
      { id: 'gemini-json-invoice', label: 'Gemini · Extraer RNC fiscal' },
      { id: 'static-template', label: 'Texto fijo sin IA' },
    ],
    actionOptions: [
      { id: 'whatsapp-reply', label: 'WhatsApp · Enviar respuesta y guardar' },
      { id: 'gmail-newsletter', label: 'Enviar newsletter masivo' },
      { id: 'notion-blank', label: 'Crear página vacía' },
    ],
    expected: {
      triggerId: 'whatsapp-msg',
      logicId: 'lookup-memory',
      aiId: 'chatgpt-context',
      actionId: 'whatsapp-reply',
    },
    sampleTrace: {
      inputPayload: 'Teléfono +18095550192: "¿Y el horario de los sábados?"',
      aiOutput: 'Contexto recuperado (consulta previa: sede central) -> Respuesta: "Los sábados abrimos de 9:00 a 13:00."',
      finalActionResult: 'Mensaje enviado al cliente y turno guardado en la hoja Historial.',
    },
  },
  {
    id: 4,
    domain: 'Negocio',
    platformLabel: 'Make',
    title: 'Registro automático de facturas PDF en contabilidad',
    prompt:
      'Cuando llega un PDF a la carpeta Facturas de Google Drive, usa Gemini para extraer proveedor y monto en JSON, valida que el total sea numérico y agrega la fila contable.',
    hint: 'Disparador Drive -> Validación numérica / JSON -> Gemini Extractor -> Hoja Contable.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'drive-pdf', label: 'Google Drive · Nuevo PDF en carpeta' },
      { id: 'whatsapp-msg', label: 'WhatsApp · Audio de voz' },
      { id: 'rss-feed', label: 'Feed RSS de noticias' },
    ],
    logicOptions: [
      { id: 'validate-json-num', label: 'Validar JSON y Total > 0' },
      { id: 'ignore-total', label: 'Omitir validación de montos' },
      { id: 'send-before-read', label: 'Enviar correo antes de leer PDF' },
    ],
    aiOptions: [
      { id: 'gemini-extract-json', label: 'Gemini · Extraer factura en JSON' },
      { id: 'chatgpt-story', label: 'ChatGPT · Resumir en prosa' },
      { id: 'none', label: 'Sin extracción IA' },
    ],
    actionOptions: [
      { id: 'sheets-accounting', label: 'Google Sheets · Libro de Gastos' },
      { id: 'calendar-event', label: 'Agendar cumpleaños' },
      { id: 'twitter-post', label: 'Publicar en redes sociales' },
    ],
    expected: {
      triggerId: 'drive-pdf',
      logicId: 'validate-json-num',
      aiId: 'gemini-extract-json',
      actionId: 'sheets-accounting',
    },
    sampleTrace: {
      inputPayload: 'Archivo: FAC-892.pdf (142 KB)',
      aiOutput: '{ "proveedor": "Distribuidora Caribe", "fecha": "2026-11-28", "total": 4850 }',
      finalActionResult: 'Fila registrada y comprobante marcado como contabilizado.',
    },
  },
  {
    id: 5,
    domain: 'Carrera',
    platformLabel: 'n8n',
    title: 'Radar inteligente de vacantes compatibles con tu CV',
    prompt:
      'Monitorea nuevas ofertas por RSS/Email, usa ChatGPT para calcular porcentaje de afinidad con tu CV, filtra solo las ≥ 80% y guárdalas en Notion/Sheets con borrador de carta.',
    hint: 'RSS/Email -> ChatGPT evalúa compatibilidad -> Filtro Score >= 80 -> Guardar en Tracker de Postulaciones.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'job-rss', label: 'RSS / Email · Nueva vacante publicada' },
      { id: 'drive-invoice', label: 'Nueva factura en Drive' },
      { id: 'pos-sale', label: 'Venta en punto de venta' },
    ],
    logicOptions: [
      { id: 'filter-score-80', label: 'Filtro: Afinidad ≥ 80%' },
      { id: 'save-all-0', label: 'Guardar todas aunque sean 10%' },
      { id: 'auto-apply-blind', label: 'Postular sin revisar' },
    ],
    aiOptions: [
      { id: 'chatgpt-fit-score', label: 'ChatGPT · Score CV + Carta base' },
      { id: 'gemini-image', label: 'Generar logotipo' },
      { id: 'none', label: 'Sin evaluación' },
    ],
    actionOptions: [
      { id: 'notion-jobs', label: 'Notion / Sheets · Guardar vacante top' },
      { id: 'delete-email', label: 'Eliminar correo' },
      { id: 'invoice-client', label: 'Emitir factura' },
    ],
    expected: {
      triggerId: 'job-rss',
      logicId: 'filter-score-80',
      aiId: 'chatgpt-fit-score',
      actionId: 'notion-jobs',
    },
    sampleTrace: {
      inputPayload: 'Vacante: "Especialista Operaciones & Excel" · Remoto',
      aiOutput: '{ "afinidad": 91, "brecha": "Ninguna crítica", "gancho_carta": "4 años optimizando KPIs..." }',
      finalActionResult: 'Vacante guardada en Tracker con borrador de presentación listo.',
    },
  },
  {
    id: 6,
    domain: 'Vida',
    platformLabel: 'Make / n8n',
    title: 'Minutas de reunión a tareas en Calendar y borrador Gmail',
    prompt:
      'Al guardarse una transcripción nueva en Drive, Gemini extrae compromisos con fecha, verifica que existan tareas válidas y crea eventos en Google Calendar + borrador de minuta en Gmail.',
    hint: 'Transcripción Drive -> Filtro tareas encontradas > 0 -> Gemini extractor de acuerdos -> Calendar + Borrador Gmail.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'transcript-drive', label: 'Drive · Nueva transcripción guardada' },
      { id: 'webhook-stripe', label: 'Pago en Stripe' },
      { id: 'shopify-order', label: 'Nuevo pedido tienda' },
    ],
    logicOptions: [
      { id: 'check-tasks-count', label: 'Filtro: Tareas con fecha > 0' },
      { id: 'spam-all', label: 'Enviar correo sin revisar' },
      { id: 'loop-infinite', label: 'Reenviar cada 5 minutos' },
    ],
    aiOptions: [
      { id: 'gemini-minutes', label: 'Gemini · Extraer acuerdos y fechas' },
      { id: 'chatgpt-rhyme', label: 'ChatGPT · Convertir a poema' },
      { id: 'none', label: 'Copiar texto crudo' },
    ],
    actionOptions: [
      { id: 'cal-plus-draft', label: 'Calendar + Borrador en Gmail' },
      { id: 'sheets-inventory', label: 'Descontar inventario' },
      { id: 'whatsapp-broadcast', label: 'Difusión a contactos' },
    ],
    expected: {
      triggerId: 'transcript-drive',
      logicId: 'check-tasks-count',
      aiId: 'gemini-minutes',
      actionId: 'cal-plus-draft',
    },
    sampleTrace: {
      inputPayload: 'Reunion_Lunes.txt (12 min transcritos)',
      aiOutput: '2 acuerdos detectados · Próxima entrega: Jueves 10:00 AM',
      finalActionResult: 'Recordatorio agendado en Calendar y borrador guardado en Gmail.',
    },
  },
  {
    id: 7,
    domain: 'Negocio',
    platformLabel: 'Make',
    title: 'Router comercial: VIP vs. Prospecto Estándar',
    prompt:
      'Recibe solicitud de cotización por Webhook, ChatGPT estima el tamaño de cuenta, un Router divide presupuesto ≥ $2,000 (atención ejecutiva) vs. estándar (guía automática).',
    hint: 'Webhook -> Router presupuestario (>= 2000 vs < 2000) -> ChatGPT scoring -> Ruta VIP + Estándar.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'webhook-quote', label: 'Webhook · Solicitud de cotización' },
      { id: 'cron-midnight', label: 'Reloj medianoche' },
      { id: 'gmail-spam', label: 'Carpeta Spam' },
    ],
    logicOptions: [
      { id: 'router-budget', label: 'Router: Presupuesto ≥ $2,000 vs < $2,000' },
      { id: 'single-path', label: 'Tratar todos igual sin enrutar' },
      { id: 'block-vip', label: 'Descartar presupuestos altos' },
    ],
    aiOptions: [
      { id: 'chatgpt-lead-tier', label: 'ChatGPT · Clasificar segmento' },
      { id: 'gemini-translate-jp', label: 'Gemini · Traducir a japonés' },
      { id: 'none', label: 'Sin análisis' },
    ],
    actionOptions: [
      { id: 'crm-plus-cal', label: 'Ruta A: Alerta VIP / Ruta B: Email guía' },
      { id: 'ignore-vip', label: 'Solo guardar en papelera' },
      { id: 'close-ticket', label: 'Cerrar sin responder' },
    ],
    expected: {
      triggerId: 'webhook-quote',
      logicId: 'router-budget',
      aiId: 'chatgpt-lead-tier',
      actionId: 'crm-plus-cal',
    },
    sampleTrace: {
      inputPayload: 'Empresa: Grupo Atlántico · Equipo: 25 personas · Presupuesto: $3,500',
      aiOutput: '{ "segmento": "VIP", "necesidad": "Automatización integral" }',
      finalActionResult: 'Ruta A ejecutada: Lead asignado a Ejecutivo Senior + link Calendar enviado.',
    },
  },
  {
    id: 8,
    domain: 'Negocio',
    platformLabel: 'n8n',
    title: 'Guardrail de escalado humano ante baja confianza',
    prompt:
      'Cuando un cliente escribe por soporte, Gemini responde usando tu base de conocimiento solo si su confianza ≥ 0.85; si es menor o pide reembolso, pausa el bot y asigna un ticket humano.',
    hint: 'Ticket/Mensaje -> IF Confianza >= 0.85 y sin reembolso -> Gemini FAQ -> Respuesta auto o Escalado.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'support-msg', label: 'Chat / Email · Nuevo ticket soporte' },
      { id: 'cron-monthly', label: 'Reporte mensual' },
      { id: 'drive-photo', label: 'Nueva foto subida' },
    ],
    logicOptions: [
      { id: 'if-confidence', label: 'IF: Confianza ≥ 0.85 y no es reembolso' },
      { id: 'always-bot', label: 'Responder siempre aunque no sepa' },
      { id: 'random-choice', label: 'Elegir al azar' },
    ],
    aiOptions: [
      { id: 'gemini-rag-score', label: 'Gemini · Respuesta FAQ + Nivel confianza' },
      { id: 'chatgpt-creative', label: 'ChatGPT · Inventar política libre' },
      { id: 'none', label: 'Sin modelo' },
    ],
    actionOptions: [
      { id: 'auto-or-escalate', label: 'Responder si seguro / Ticket humano si duda' },
      { id: 'auto-refund-all', label: 'Aprobar reembolsos sin permiso' },
      { id: 'delete-ticket', label: 'Borrar ticket' },
    ],
    expected: {
      triggerId: 'support-msg',
      logicId: 'if-confidence',
      aiId: 'gemini-rag-score',
      actionId: 'auto-or-escalate',
    },
    sampleTrace: {
      inputPayload: '"Quiero cancelar mi suscripción anual y pedir devolución"',
      aiOutput: '{ "confianza": 0.42, "intencion": "reembolso", "requiere_humano": true }',
      finalActionResult: 'Bot silenciado; ticket escalado al equipo humano con resumen del caso.',
    },
  },
  {
    id: 9,
    domain: 'Vida',
    platformLabel: 'Make / n8n',
    title: 'Briefing ejecutivo diario a las 7:30 AM',
    prompt:
      'Todos los días a las 7:30 AM, lee tus eventos de Google Calendar y correos prioritarios, Gemini redacta un briefing de 5 viñetas accionables y lo envía a tu WhatsApp/Telegram.',
    hint: 'Disparador Cron 7:30 AM -> Filtrar eventos de hoy -> Gemini sintetizador -> Envío a WhatsApp/Telegram.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'cron-730', label: 'Programador Cron · Diario 7:30 AM' },
      { id: 'webhook-form', label: 'Formulario de ventas' },
      { id: 'new-invoice', label: 'Nueva factura' },
    ],
    logicOptions: [
      { id: 'merge-today', label: 'Agrupar solo eventos y correos de hoy' },
      { id: 'fetch-last-year', label: 'Leer correos de hace 2 años' },
      { id: 'send-empty', label: 'Enviar mensaje vacío' },
    ],
    aiOptions: [
      { id: 'gemini-briefing', label: 'Gemini · Briefing en 5 viñetas' },
      { id: 'chatgpt-code', label: 'ChatGPT · Código Python' },
      { id: 'none', label: 'Volcar XML sin procesar' },
    ],
    actionOptions: [
      { id: 'send-personal-msg', label: 'Telegram / WhatsApp · Enviar resumen' },
      { id: 'post-linkedin', label: 'Publicar agenda en LinkedIn' },
      { id: 'delete-calendar', label: 'Limpiar calendario' },
    ],
    expected: {
      triggerId: 'cron-730',
      logicId: 'merge-today',
      aiId: 'gemini-briefing',
      actionId: 'send-personal-msg',
    },
    sampleTrace: {
      inputPayload: '3 reuniones hoy + 2 correos marcados como importantes',
      aiOutput: 'Buenos días: 1) 09:00 Comité · 2) Responder propuesta Banco X antes de 12:00...',
      finalActionResult: 'Briefing recibido puntualmente a las 07:30 AM.',
    },
  },
  {
    id: 10,
    domain: 'Negocio',
    platformLabel: 'n8n',
    title: 'Flujo resiliente de cotizaciones con manejo de errores JSON',
    prompt:
      'Recibe pedido por Webhook, ChatGPT genera la cotización en JSON, un validador verifica la estructura y en caso de error reintenta una vez antes de avisar al administrador.',
    hint: 'Webhook -> Validador JSON con ruta de error/reintento -> ChatGPT cotizador JSON -> PDF/Email + Fallback.',
    maxPoints: 10,
    triggerOptions: [
      { id: 'webhook-order', label: 'Webhook · Solicitud de cotización' },
      { id: 'cron-annual', label: 'Reloj anual' },
      { id: 'manual-note', label: 'Nota manual' },
    ],
    logicOptions: [
      { id: 'retry-on-json-err', label: 'Error Handler: Validar JSON + 1 reintento' },
      { id: 'crash-silently', label: 'Ignorar errores de formato' },
      { id: 'skip-validation', label: 'Enviar JSON roto al cliente' },
    ],
    aiOptions: [
      { id: 'chatgpt-quote-json', label: 'ChatGPT · Cotización en JSON estricto' },
      { id: 'gemini-haiku', label: 'Gemini · Poema corto' },
      { id: 'none', label: 'Sin cálculo IA' },
    ],
    actionOptions: [
      { id: 'pdf-or-alert', label: 'Enviar PDF al cliente / Alerta admin si falla' },
      { id: 'drop-request', label: 'Descartar solicitud' },
      { id: 'public-tweet', label: 'Publicar precios internos' },
    ],
    expected: {
      triggerId: 'webhook-order',
      logicId: 'retry-on-json-err',
      aiId: 'chatgpt-quote-json',
      actionId: 'pdf-or-alert',
    },
    sampleTrace: {
      inputPayload: 'Pedido #409: 3 talleres corporativos + soporte',
      aiOutput: 'Intento 1 válido -> { "subtotal": 1800, "itbis": 324, "total": 2124 }',
      finalActionResult: 'Cotización PDF generada y enviada; ruta de error sin incidencias.',
    },
  },
];

export function validateWorkflowChallenge(
  challenge: WorkflowChallengeItem,
  selection: WorkflowSelection
): WorkflowValidationResult {
  const triggerOk = selection.triggerId === challenge.expected.triggerId;
  const logicOk = selection.logicId === challenge.expected.logicId;
  const aiOk = selection.aiId === challenge.expected.aiId;
  const actionOk = selection.actionId === challenge.expected.actionId;

  const nodeResults = [
    {
      stage: '1. Disparador (Trigger)',
      passed: triggerOk,
      message: triggerOk
        ? 'Disparador correcto para iniciar el flujo en tiempo real.'
        : 'El disparador seleccionado no corresponde al evento inicial del reto.',
    },
    {
      stage: '2. Cerebro IA (ChatGPT / Gemini)',
      passed: aiOk,
      message: aiOk
        ? 'Modelo y formato de salida compatibles con los nodos siguientes.'
        : 'Ajusta el nodo de IA o su formato de salida para que el flujo pueda procesarlo.',
    },
    {
      stage: '3. Lógica / Memoria / Control',
      passed: logicOk,
      message: logicOk
        ? 'Regla condicional o memoria configurada con seguridad.'
        : 'Sin la regla/memoria adecuada este flujo procesará casos inválidos o perderá contexto.',
    },
    {
      stage: '4. Acción Final',
      passed: actionOk,
      message: actionOk
        ? 'Destino final conectado y verificado.'
        : 'La acción final no cumple el objetivo de negocio/carrera/vida del reto.',
    },
  ];

  const valid = triggerOk && logicOk && aiOk && actionOk;
  const firstFailed = nodeResults.find((n) => !n.passed);
  const feedback = valid
    ? `Flujo validado en ${challenge.platformLabel}: los 4 nodos pasaron la prueba de ejecución.`
    : `Falló en ${firstFailed?.stage}: ${firstFailed?.message}`;

  return {
    valid,
    nodeResults,
    feedback,
  };
}

export function computeWorkflowPoints(
  maxPoints: number,
  attemptsBeforeSuccess: number,
  usedHint: boolean
): number {
  let penalty = 0;
  if (usedHint) penalty += 2;
  if (attemptsBeforeSuccess > 1) {
    penalty += Math.min(4, attemptsBeforeSuccess - 1);
  }
  return Math.max(4, maxPoints - penalty);
}

export interface NoCodeWorkflowSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

export const NoCodeWorkflowSimulator: React.FC<NoCodeWorkflowSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const challenge = NOCODE_WORKFLOW_CHALLENGES[activeIdx];

  const [selections, setSelections] = useState<Record<number, WorkflowSelection>>(() => {
    const initial: Record<number, WorkflowSelection> = {};
    for (const c of NOCODE_WORKFLOW_CHALLENGES) {
      initial[c.id] = {
        triggerId: c.triggerOptions[1]?.id || c.triggerOptions[0].id,
        logicId: c.logicOptions[1]?.id || c.logicOptions[0].id,
        aiId: c.aiOptions[1]?.id || c.aiOptions[0].id,
        actionId: c.actionOptions[1]?.id || c.actionOptions[0].id,
      };
    }
    return initial;
  });

  const [showHint, setShowHint] = useState<Record<number, boolean>>({});
  const [attempts, setAttempts] = useState<Record<number, number>>({});
  const [results, setResults] = useState<Record<number, WorkflowValidationResult>>({});
  const [scores, setScores] = useState<Record<number, number>>({});

  const currentSelection = selections[challenge.id];
  const currentResult = results[challenge.id];
  const currentScore = scores[challenge.id];
  const hintVisible = Boolean(showHint[challenge.id]);

  const totalEarned = useMemo(
    () => Object.values(scores).reduce((sum, pts) => sum + pts, 0),
    [scores]
  );
  const maxTotal = useMemo(
    () => NOCODE_WORKFLOW_CHALLENGES.reduce((sum, c) => sum + c.maxPoints, 0),
    []
  );
  const solvedCount = useMemo(() => Object.keys(scores).length, [scores]);

  const updateNode = (field: keyof WorkflowSelection, value: string) => {
    setSelections((prev) => ({
      ...prev,
      [challenge.id]: {
        ...prev[challenge.id],
        [field]: value,
      },
    }));
    setResults((prev) => {
      if (!prev[challenge.id]) return prev;
      const copy = { ...prev };
      delete copy[challenge.id];
      return copy;
    });
  };

  const handleRunTest = () => {
    const nextAttemptCount = (attempts[challenge.id] ?? 0) + 1;
    setAttempts((prev) => ({ ...prev, [challenge.id]: nextAttemptCount }));

    const validation = validateWorkflowChallenge(challenge, currentSelection);
    setResults((prev) => ({ ...prev, [challenge.id]: validation }));

    if (validation.valid) {
      const earned = computeWorkflowPoints(
        challenge.maxPoints,
        nextAttemptCount,
        Boolean(showHint[challenge.id])
      );
      setScores((prev) => ({
        ...prev,
        [challenge.id]: Math.max(prev[challenge.id] ?? 0, earned),
      }));
      onInteract?.();
    }
  };

  const handleResetChallenge = () => {
    setSelections((prev) => ({
      ...prev,
      [challenge.id]: {
        triggerId: challenge.triggerOptions[1]?.id || challenge.triggerOptions[0].id,
        logicId: challenge.logicOptions[1]?.id || challenge.logicOptions[0].id,
        aiId: challenge.aiOptions[1]?.id || challenge.aiOptions[0].id,
        actionId: challenge.actionOptions[1]?.id || challenge.actionOptions[0].id,
      },
    }));
    setResults((prev) => {
      const copy = { ...prev };
      delete copy[challenge.id];
      return copy;
    });
  };

  return (
    <section
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm ${className}`}
      aria-label="Simulador de 10 Retos de Flujos Visuales Make y n8n"
    >
      {/* Cabecera */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              Simulador 2 · 10 Retos de Flujos Visuales
            </span>
            <span aria-hidden="true">·</span>
            <span>Make &amp; n8n sin código</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
              {solvedCount}/10 completados
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Workflow className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Constructor y Depurador de Agentes por Nodos</span>
          </h3>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
          <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalEarned} / {maxTotal} pts
          </span>
        </div>
      </div>

      {/* Navegación 1..10 */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
        {NOCODE_WORKFLOW_CHALLENGES.map((item, idx) => {
          const isCurrent = idx === activeIdx;
          const isSolved = scores[item.id] !== undefined;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`min-w-[36px] h-9 px-2.5 rounded-lg border text-xs font-mono font-bold tabular-nums transition-colors ${
                isCurrent
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : isSolved
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={`Reto ${item.id}: ${item.title}`}
            >
              {item.id}
            </button>
          );
        })}
      </div>

      {/* Cuerpo del reto */}
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                Reto {challenge.id} de 10
              </span>
              <span aria-hidden="true">·</span>
              <span>{challenge.domain}</span>
              <span aria-hidden="true">·</span>
              <span>Entorno: {challenge.platformLabel}</span>
              {currentScore !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    +{currentScore} pts ganados
                  </span>
                </>
              )}
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {challenge.title}
            </h4>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {challenge.prompt}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setShowHint((prev) => ({ ...prev, [challenge.id]: !prev[challenge.id] }))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{hintVisible ? 'Ocultar pista' : 'Ver pista (-2 pts)'}</span>
          </button>
        </div>

        {hintVisible && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <strong>Pista:</strong> {challenge.hint}
          </div>
        )}

        {/* Pipeline Visual de 4 Nodos */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
          {/* Nodo 1 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>1. Disparador</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden xl:inline" />
            </div>
            <select
              aria-label="Seleccionar nodo disparador"
              value={currentSelection.triggerId}
              onChange={(e) => updateNode('triggerId', e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {challenge.triggerOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Nodo 2 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>2. Cerebro IA</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden xl:inline" />
            </div>
            <select
              aria-label="Seleccionar nodo de IA"
              value={currentSelection.aiId}
              onChange={(e) => updateNode('aiId', e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {challenge.aiOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Nodo 3 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span className="flex items-center gap-1">
                <GitBranch className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>3. Lógica / Memoria</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden xl:inline" />
            </div>
            <select
              aria-label="Seleccionar nodo de lógica o memoria"
              value={currentSelection.logicId}
              onChange={(e) => updateNode('logicId', e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {challenge.logicOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Nodo 4 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>4. Acción Final</span>
            </div>
            <select
              aria-label="Seleccionar nodo de acción final"
              value={currentSelection.actionId}
              onChange={(e) => updateNode('actionId', e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {challenge.actionOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Barra de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunTest}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Ejecutar flujo de prueba</span>
            </button>
            <button
              type="button"
              onClick={handleResetChallenge}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar reto</span>
            </button>
          </div>

          {activeIdx < NOCODE_WORKFLOW_CHALLENGES.length - 1 && (
            <button
              type="button"
              onClick={() => setActiveIdx((i) => Math.min(NOCODE_WORKFLOW_CHALLENGES.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>Siguiente reto</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Diagnóstico y Traza */}
        {currentResult && (
          <div className="space-y-3 pt-1">
            <div
              className={`rounded-xl border p-3.5 text-xs font-medium flex items-start gap-2.5 ${
                currentResult.valid
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
              }`}
            >
              {currentResult.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{currentResult.feedback}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {currentResult.nodeResults.map((nr) => (
                <div
                  key={nr.stage}
                  className={`rounded-lg border p-3 text-xs space-y-1 ${
                    nr.passed
                      ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
                      : 'border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20'
                  }`}
                >
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    {nr.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <span>{nr.stage}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {nr.message}
                  </p>
                </div>
              ))}
            </div>

            {currentResult.valid && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 p-4 space-y-2 text-xs font-mono">
                <p className="text-emerald-400 font-semibold">
                  Traza de ejecución simulada
                </p>
                <p>
                  <span className="text-slate-400">Entrada:</span> {challenge.sampleTrace.inputPayload}
                </p>
                <p>
                  <span className="text-slate-400">Salida IA:</span> {challenge.sampleTrace.aiOutput}
                </p>
                <p>
                  <span className="text-slate-400">Acción:</span> {challenge.sampleTrace.finalActionResult}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
