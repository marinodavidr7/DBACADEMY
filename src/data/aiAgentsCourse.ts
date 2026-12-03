import type { Course } from '../types';

export const AI_AGENTS_COURSE: Course = {
  id: 'agentes-ia-sin-codigo-01',
  title: 'Agentes de IA a Tu Alcance: Automatiza Tu Negocio, Tu Carrera y Tu Vida — Sin Código',
  subtitle:
    'Aprende a diseñar, conectar y auditar agentes autónomos con Make, n8n visual, ChatGPT y Gemini sin escribir una sola línea de código.',
  description:
    'Programa progresivo en 5 módulos con simuladores prácticos en cada etapa. Pasarás de comprender los fundamentos de los agentes sin código a construir flujos visuales en Make y n8n, dominar técnicas avanzadas de prompting para ChatGPT y Gemini, validar despliegues en escenarios reales de negocio, carrera y vida, y auditar tu proyecto final integrador.',
  category: 'IA y Automatización',
  level: 'beginner',
  priceCents: 0,
  currency: 'DOP',
  coverImage: '/assets/images/cover_ai_agents_gold_1795884816631.jpg',
  instructorId: 'platform-faculty',
  instructorName: 'Equipo DB Academy R.D',
  published: false,
  technologies: ['Make', 'n8n', 'ChatGPT', 'Gemini', 'Agentes IA', 'Automatización'],
  modulesCount: 5,
  totalLessons: 15,
  modules: [
    {
      id: 'mod-ia-1',
      title: 'MÓDULO 1 — INTRODUCCIÓN A LOS AGENTES DE IA SIN CÓDIGO',
      durationMinutes: 65,
      quizEnabled: true,
      quizQuestion: '¿Qué diferencia a un agente de IA de un chatbot tradicional?',
      quizOptions: [
        'Un agente persigue un objetivo usando reglas, memoria y herramientas conectadas (correo, hojas, calendario)',
        'Un agente solo responde preguntas de cultura general sin acceso a herramientas',
        'Un agente requiere programar obligatoriamente en Python o C++',
        'No existe diferencia práctica entre ambos',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m1-1',
          prompt: '¿Qué diferencia principalmente a un agente de IA de una conversación puntual en un chat?',
          explanation:
            'Un agente combina instrucciones estructuradas, memoria y acceso a herramientas externas (como hojas de cálculo, correo o calendario) para ejecutar tareas de punta a punta.',
          multiple: false,
          options: [
            { id: 'a', text: 'Combina objetivo, reglas de control, memoria y herramientas para ejecutar acciones reales' },
            { id: 'b', text: 'Responde únicamente con textos más largos' },
            { id: 'c', text: 'Solo funciona pagando servidores propios en la nube' },
            { id: 'd', text: 'No necesita contexto ni límites claros' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m1-2',
          prompt: '¿Para qué sirve definir Guardrails (reglas de control) en un agente sin código?',
          explanation:
            'Los guardrails evitan que el agente invente precios, prometa condiciones inexistentes o ejecute envíos masivos sin validación humana.',
          multiple: false,
          options: [
            { id: 'a', text: 'Para acelerar la velocidad de internet del usuario' },
            { id: 'b', text: 'Para evitar alucinaciones, proteger datos y escalar casos delicados a una persona' },
            { id: 'c', text: 'Para eliminar la necesidad de probar el flujo' },
            { id: 'd', text: 'Para obligar a que todas las respuestas sean poemas' },
          ],
          correctIndexes: [1],
        },
      ],
      lessons: [
        {
          id: 'les-ia-1-1',
          title: '1.1 Chatbot vs. Asistente vs. Agente de IA sin código',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Comprende el salto mental de hacer preguntas sueltas a delegar procesos completos en tres niveles de automatización.',
          content:
            '<h3>Tres niveles de trabajo con Inteligencia Artificial</h3>' +
            '<p>La mayoría de usuarios se queda en el <strong>Nivel 1 (Chat puntual)</strong>: abre ChatGPT o Gemini, pega un texto y copia la respuesta manualmente. Un verdadero <strong>Agente de IA</strong> sube al Nivel 3 porque opera con un ciclo continuo: <em>Percibir → Decidir → Actuar → Verificar</em>.</p>' +
            '<ul>' +
            '<li><strong>Chatbot tradicional:</strong> sigue un árbol rígido de botones (“Presiona 1 para ventas”). Si sales del guion, falla.</li>' +
            '<li><strong>Asistente conversacional (Custom GPT / Gemini Gem):</strong> entiende lenguaje natural, recuerda instrucciones permanentes y consulta archivos propios.</li>' +
            '<li><strong>Agente autónomo (Make / n8n + LLM):</strong> se dispara solo ante un evento (nuevo correo, formulario o mensaje de WhatsApp), razona con IA, consulta una base de datos y ejecuta acciones en tus apps.</li>' +
            '</ul>' +
            '<p>No necesitas programar: las plataformas visuales reemplazan el código por bloques conectados con flechas.</p>',
        },
        {
          id: 'les-ia-1-2',
          title: '1.2 Arquitectura de 5 pilares y Laboratorio Inicial de Agentes',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Diseña agentes confiables ensamblando Rol, Contexto, Guardrails, Formato y Herramientas en el simulador práctico del Módulo 1.',
          content:
            '<h3>Los 5 pilares de todo agente confiable</h3>' +
            '<p>Antes de abrir Make o n8n, todo agente sólido se diseña sobre cinco piezas claras:</p>' +
            '<ol>' +
            '<li><strong>Rol e identidad:</strong> quién es el agente y qué tono usa con el cliente o contigo.</li>' +
            '<li><strong>Contexto y objetivo:</strong> qué problema resuelve y qué datos debe recolectar o transformar.</li>' +
            '<li><strong>Reglas de control (Guardrails):</strong> qué tiene estrictamente prohibido inventar y cuándo debe pedir ayuda humana.</li>' +
            '<li><strong>Formato de salida:</strong> texto corto para WhatsApp, tabla comparativa o <code>JSON</code> limpio para conectar con otra app.</li>' +
            '<li><strong>Herramientas y memoria:</strong> Google Sheets, Calendar, Gmail o Drive donde lee y guarda información real.</li>' +
            '</ol>' +
            '<p>Pon en práctica estos 5 pilares configurando y evaluando tu primer agente en el <strong>Simulador 1</strong>:</p>' +
            '<p>[[simulador:agente-prompt-lab]]</p>',
        },
        {
          id: 'les-ia-1-3',
          title: '1.3 Tu mapa de automatización: Negocio, Carrera y Vida',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Aplica la regla R-F-E (Repetitivo, Frecuente y Estructurable) para elegir qué automatizar primero.',
          content:
            '<h3>¿Qué conviene delegar a un agente primero?</h3>' +
            '<p>No intentes automatizar toda tu empresa o semana el primer día. Elige procesos que cumplan tres criterios:</p>' +
            '<ul>' +
            '<li><strong>Negocio:</strong> responder preguntas frecuentes con catálogo real, clasificar prospectos en un CRM en Google Sheets y preparar borradores de cotización.</li>' +
            '<li><strong>Carrera:</strong> adaptar tu CV a vacantes concretas, detectar brechas de habilidades y simular entrevistas técnicas o de liderazgo.</li>' +
            '<li><strong>Vida diaria:</strong> convertir audios o notas rápidas en tareas con fecha límite y recibir un resumen matutino de tu agenda.</li>' +
            '</ul>' +
            '<p>Si una tarea te toma más de 15 minutos al día y sigue siempre los mismos criterios, es candidata ideal para un agente.</p>',
        },
      ],
    },
    {
      id: 'mod-ia-2',
      title: 'MÓDULO 2 — AUTOMATIZACIÓN CON MAKE Y N8N',
      durationMinutes: 75,
      quizEnabled: true,
      quizQuestion: '¿Qué es un Webhook en Make o n8n?',
      quizOptions: [
        'Una dirección URL receptora que despierta tu flujo al instante cuando ocurre un evento en otra app',
        'Un tipo de base de datos para guardar imágenes pesadas',
        'Una extensión exclusiva para editar hojas de Excel sin internet',
        'Un botón para borrar el historial del navegador',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m2-1',
          prompt: '¿Por qué es clave pedir salida en formato JSON al nodo de ChatGPT o Gemini dentro de Make o n8n?',
          explanation:
            'El JSON separa cada dato en campos etiquetados (nombre, urgencia, total) para mapearlos visualmente a columnas de Google Sheets o mensajes de CRM.',
          multiple: false,
          options: [
            { id: 'a', text: 'Permite mapear cada campo individual (ej. nombre, monto, prioridad) hacia Sheets o CRM sin errores' },
            { id: 'b', text: 'Hace que el texto sea ilegible para el usuario final' },
            { id: 'c', text: 'Evita tener que conectar un disparador al inicio del flujo' },
            { id: 'd', text: 'Solo funciona en flujos de diseño gráfico' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m2-2',
          prompt: '¿Para qué sirve un Router o nodo IF entre el módulo de IA y la acción final?',
          explanation:
            'Los routers y condicionales bifurcan el flujo según reglas de negocio: por ejemplo, notificar urgente si confianza < 0.85 o presupuesto >= 2000.',
          multiple: false,
          options: [
            { id: 'a', text: 'Para dividir el camino según condiciones (ej. VIP vs Estándar o escalado humano)' },
            { id: 'b', text: 'Para aumentar el costo de cada ejecución' },
            { id: 'c', text: 'Para cambiar el idioma del navegador' },
            { id: 'd', text: 'Para duplicar correos repetidos' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-2-1',
          title: '2.1 Webhooks, Triggers y conectores visuales en Make y n8n',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Comprende cómo Make y n8n escuchan eventos en tiempo real (formularios, Gmail, Drive, Cron) y transportan variables entre nodos.',
          content:
            '<h3>La columna vertebral de la automatización visual</h3>' +
            '<p>Tanto en <strong>Make</strong> como en <strong>n8n</strong>, todo agente automatizado funciona como una línea de ensamblaje visual compuesta por cuatro etapas:</p>' +
            '<ul>' +
            '<li><strong>Disparador (Trigger):</strong> el evento que inicia el escenario (Webhook al enviarse un formulario, nuevo correo en Gmail, archivo en Drive o reloj Cron cada mañana).</li>' +
            '<li><strong>Cerebro IA:</strong> módulo de OpenAI / ChatGPT o Google Gemini que interpreta el evento y genera respuesta o JSON estructurado.</li>' +
            '<li><strong>Lógica y memoria:</strong> filtros condicionales, Routers y lectura previa en Google Sheets o Notion.</li>' +
            '<li><strong>Acción final:</strong> registra el lead, agenda reunión en Calendar o envía notificación por WhatsApp/Slack.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-2-2',
          title: '2.2 Simulador Make / n8n: Routers, filtros y 10 flujos sin código',
          durationMinutes: 35,
          type: 'text',
          status: 'published',
          summary:
            'Conecta disparadores, cerebros IA, filtros condicionales y acciones finales superando los 10 retos visuales de Make y n8n.',
          content:
            '<h3>Piensa en flujos: conecta Trigger → IA → Lógica → Acción</h3>' +
            '<p>Cuando conectas aplicaciones en Make o n8n, cada nodo entrega campos etiquetados al siguiente bloque. Si el nodo de IA devuelve JSON limpio y colocas un <strong>Router / IF</strong> antes de actuar, evitas errores y escalas solo lo necesario.</p>' +
            '<p>Completa ahora los <strong>10 retos interactivos del Simulador 2 (Make y n8n)</strong>:</p>' +
            '<p>[[simulador:flujo-agentes-nocode]]</p>',
        },
        {
          id: 'les-ia-2-3',
          title: '2.3 Memoria persistente en Sheets / Airtable y manejo de errores',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Evita agentes amnésicos guardando historial por usuario y añadiendo rutas de reintento ante fallos de red o JSON.',
          content:
            '<h3>Dale memoria persistente y resiliencia a tus flujos</h3>' +
            '<p>En Make y n8n cada ejecución empieza desde cero, a menos que conectes una memoria externa:</p>' +
            '<ol>' +
            '<li><strong>Lectura previa (Lookup):</strong> antes de llamar a ChatGPT o Gemini, busca en Google Sheets o Airtable las últimas interacciones asociadas al teléfono o correo del cliente.</li>' +
            '<li><strong>Escritura posterior:</strong> al enviar la respuesta, registra la nueva interacción con fecha y resumen.</li>' +
            '<li><strong>Manejo de errores (Error Handler):</strong> configura un reintento automático si una API tarda en responder y una alerta al administrador si un JSON llega incompleto.</li>' +
            '</ol>',
        },
      ],
    },
    {
      id: 'mod-ia-3',
      title: 'MÓDULO 3 — PROMPTS AVANZADOS PARA CHATGPT Y GEMINI',
      durationMinutes: 70,
      quizEnabled: true,
      quizQuestion: '¿Por qué usar ejemplos Few-Shot junto a restricciones negativas mejora drásticamente la confiabilidad de un agente?',
      quizOptions: [
        'Muestra al modelo exactamente el formato esperado y fija límites estrictos sobre qué no debe inventar',
        'Obliga al modelo a escribir textos más largos y poéticos',
        'Elimina la necesidad de tener contexto o datos de referencia',
        'Sirve únicamente para generar imágenes en 3D',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m3-1',
          prompt: '¿Qué ventaja clave aporta exigir salida JSON estricta en un prompt conectado a Make o n8n?',
          explanation:
            'Sin saludos ni Markdown alrededor, el módulo Parse JSON puede mapear cada campo (proveedor, monto, prioridad) sin romperse.',
          multiple: false,
          options: [
            { id: 'a', text: 'Permite parsear y mapear cada dato automáticamente hacia hojas o CRM sin romper el flujo' },
            { id: 'b', text: 'Hace que el modelo tarde el triple en responder' },
            { id: 'c', text: 'Impide usar Google Sheets como destino' },
            { id: 'd', text: 'Solo funciona cuando el usuario escribe en inglés' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m3-2',
          prompt: '¿Cuándo conviene combinar Chain-of-Thought con una cláusula de preguntas clarificadoras?',
          explanation:
            'Pedir análisis paso a paso evita puntajes arbitrarios, y exigir preguntas previas cuando falta información clave elimina suposiciones erróneas.',
          multiple: false,
          options: [
            { id: 'a', text: 'En evaluaciones complejas (CV, cotizaciones, planes semanales) donde asumir datos causaría errores' },
            { id: 'b', text: 'Únicamente cuando quieres que la IA invente horarios de trabajo' },
            { id: 'c', text: 'Para borrar las instrucciones del System Prompt' },
            { id: 'd', text: 'Nunca deben combinarse en un mismo asistente' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-3-1',
          title: '3.1 System Prompts, restricciones negativas, GPTs y Gemini Gems',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Aprende a redactar instrucciones maestras reutilizables en Custom GPTs y Gemini Gems que previenen alucinaciones.',
          content:
            '<h3>De repetir prompts a diseñar especialistas blindados</h3>' +
            '<p>Tanto los <strong>Custom GPTs</strong> de ChatGPT como los <strong>Gems</strong> de Gemini se apoyan en un <em>System Prompt</em> persistente. Su calidad determina si tu agente es confiable o improvisa respuestas peligrosas.</p>' +
            '<ul>' +
            '<li><strong>Restricciones negativas explícitas:</strong> especifica lo que está prohibido (“Nunca inventes precios”, “No prometas fechas no verificadas en la tabla”).</li>' +
            '<li><strong>Cuándo usar ChatGPT vs. Gemini:</strong> ChatGPT brilla en Custom GPTs y salida JSON estricta; Gemini destaca en contexto largo e integración directa con Docs, Drive y Gmail.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-3-2',
          title: '3.2 Estudio de Prompts Avanzados: Few-Shot, Chain-of-Thought y JSON',
          durationMinutes: 30,
          type: 'text',
          status: 'published',
          summary:
            'Calibra prompts profesionales para ChatGPT y Gemini en 5 retos prácticos con simulación de salida ingenua vs. salida blindada.',
          content:
            '<h3>Domina las 5 técnicas de Prompt Engineering para agentes</h3>' +
            '<p>Antes de conectar un modelo a tus clientes o flujos de trabajo, prueba cómo cambia la respuesta al activar bloques de <strong>System Prompt</strong>, <strong>Few-Shot</strong>, <strong>Chain-of-Thought</strong>, <strong>JSON estricto</strong> y <strong>Manejo de incertidumbre</strong>.</p>' +
            '<p>Completa los 5 retos interactivos del <strong>Simulador 3 (ChatGPT y Gemini)</strong>:</p>' +
            '<p>[[simulador:prompts-avanzados-ia]]</p>',
        },
        {
          id: 'les-ia-3-3',
          title: '3.3 Manejo de incertidumbre y asistentes reutilizables de carrera/vida',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Configura tu agente para preguntar antes de asumir datos y crea asistentes reales para CV, estudio y minutas.',
          content:
            '<h3>Enséñale a tu agente a preguntar antes de adivinar</h3>' +
            '<p>El error número uno de un prompt mal diseñado es forzar a la IA a responder aunque le falten datos críticos. Añade siempre una cláusula final de verificación:</p>' +
            '<ul>' +
            '<li><strong>Coach de Carrera (ChatGPT):</strong> compara tu perfil real contra vacantes ATS y simula entrevistas bajo el método <em>STAR</em> sin inventar logros.</li>' +
            '<li><strong>Extractor de Minutas (Gemini):</strong> separa acuerdos de pendientes con responsable y etiqueta <code>Fecha por definir</code> si no se mencionó plazo.</li>' +
            '</ul>',
        },
      ],
    },
    {
      id: 'mod-ia-4',
      title: 'MÓDULO 4 — AGENTES DE IA EN EL MUNDO REAL',
      durationMinutes: 75,
      quizEnabled: true,
      quizQuestion: '¿Qué combinación operativa hace seguro a un agente en producción con clientes o documentos reales?',
      quizOptions: [
        'Umbral de confianza calibrado + validación de esquema + pre-filtro de ruido + escalado Human-in-the-Loop',
        'Permitir que el agente responda sin límites aunque tenga 40% de confianza',
        'Eliminar el registro en CRM o Sheets para que nadie revise lo enviado',
        'Procesar todo el spam entrante con el modelo más costoso',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m4-1',
          prompt: 'En un agente comercial de WhatsApp + CRM, ¿qué datos críticos debe guardar el flujo tras calificar al prospecto?',
          explanation:
            'Guardar contacto, necesidad detectada, prioridad/presupuesto y siguiente paso permite cerrar ventas con contexto completo.',
          multiple: false,
          options: [
            { id: 'a', text: 'Contacto, necesidad detectada, prioridad y siguiente paso sugerido' },
            { id: 'b', text: 'Únicamente la hora del saludo inicial' },
            { id: 'c', text: 'Contraseñas privadas del equipo' },
            { id: 'd', text: 'No hace falta guardar trazabilidad' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m4-2',
          prompt: '¿Qué logra activar un pre-filtro de ruido antes del nodo IA en un flujo real?',
          explanation:
            'Descarta mensajes vacíos, spam o correos internos antes de consumir tokens u operaciones, bajando costos hasta un 65%.',
          multiple: false,
          options: [
            { id: 'a', text: 'Evita gastar tokens y operaciones en spam o mensajes vacíos' },
            { id: 'b', text: 'Borra los archivos de Google Drive del usuario' },
            { id: 'c', text: 'Desactiva las respuestas de Gemini y ChatGPT' },
            { id: 'd', text: 'Duplica cada factura procesada' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-4-1',
          title: '4.1 Casos reales: Ventas WhatsApp/CRM, Facturas Drive y Radar de Carrera',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Analiza arquitecturas probadas en producción para negocios (leads y facturas), carrera profesional y organización personal.',
          content:
            '<h3>Tres frentes donde los agentes pagan su propio costo desde la primera semana</h3>' +
            '<ul>' +
            '<li><strong>Negocio — Recepcionista WhatsApp + CRM:</strong> atiende dudas frecuentes con precios oficiales en Google Sheets, califica urgencia y agenda o escala al vendedor.</li>' +
            '<li><strong>Negocio — Digitalizador de facturas:</strong> recibe PDFs o fotos en Google Drive, extrae proveedor, fecha, ITBIS y total con Gemini en JSON y actualiza el libro contable.</li>' +
            '<li><strong>Carrera y Vida — Radar ATS y Briefing matutino:</strong> filtra vacantes compatibles con tu perfil real y resume tu agenda diaria sin enviar mensajes externos sin confirmación.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-4-2',
          title: '4.2 Simulador Mundo Real: Umbral de confianza, ROI y Human-in-the-Loop',
          durationMinutes: 30,
          type: 'text',
          status: 'published',
          summary:
            'Calibra parámetros operativos reales y ejecuta pruebas de estrés en 4 escenarios de Negocio, Carrera y Vida.',
          content:
            '<h3>Audita el comportamiento real bajo incertidumbre</h3>' +
            '<p>Un agente que funciona bien en un ejemplo bonito puede fallar ante un audio confuso, una factura borrosa o un cliente molesto. Ajusta el <strong>umbral de confianza</strong>, activa <strong>Human-in-the-Loop</strong>, valida esquemas y filtra ruido en el <strong>Simulador 4 (Mundo Real)</strong>:</p>' +
            '<p>[[simulador:agentes-mundo-real]]</p>',
        },
        {
          id: 'les-ia-4-3',
          title: '4.3 Entregable práctico: Diseña tu agente aplicado de punta a punta',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Documenta el diseño operativo de un agente real para tu negocio, empleo o rutina semanal.',
          content:
            '<h3>Actividad práctica evaluada</h3>' +
            '<p>Prepara una ficha de 1 página (PDF, Word o captura de tu flujo en Make/n8n) especificando:</p>' +
            '<ol>' +
            '<li>Disparador inicial y datos de entrada.</li>' +
            '<li>Instrucciones clave y 2 guardrails obligatorios.</li>' +
            '<li>Memoria en Sheets/Notion y regla exacta de escalado humano.</li>' +
            '</ol>',
          assignmentConfig: {
            enabled: true,
            title: 'Blueprint Operativo de Agente en el Mundo Real',
            instructions:
              'Sube un documento PDF, DOCX o captura con el diseño de los 5 pilares, nodos (Trigger → IA → Filtro → Acción) y regla de escalado humano de tu agente.',
            maxScore: 100,
            allowedFileTypes: '.pdf,.docx,.png,.jpg,.jpeg',
          },
        },
      ],
    },
    {
      id: 'mod-ia-5',
      title: 'MÓDULO 5 — PROYECTO FINAL',
      durationMinutes: 70,
      quizEnabled: true,
      quizQuestion: '¿Cuál es la mejor práctica antes de dejar un agente enviando correos o cotizaciones automáticamente a clientes?',
      quizOptions: [
        'Probarlo primero en modo borrador o supervisión humana (Human-in-the-Loop) con tope de gasto y filtro anti-bucles',
        'Activarlo directo a toda la base de clientes sin pruebas previas',
        'Compartir tus llaves de API públicamente en el sitio web',
        'Quitar todas las validaciones de formato para que nunca falle',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m5-1',
          prompt: 'Si un flujo en Make o n8n se dispara al llegar un correo y también envía respuestas por correo, ¿qué regla evita un bucle infinito?',
          explanation:
            'Excluir tu propia dirección remitente y el asunto de respuesta en el filtro inicial evita que el agente se responda a sí mismo indefinidamente.',
          multiple: false,
          options: [
            { id: 'a', text: 'Colocar un filtro anti-bucles que excluya tu propia dirección remitente antes del nodo IA' },
            { id: 'b', text: 'Quitar todos los filtros del escenario' },
            { id: 'c', text: 'Ejecutar el Cron cada 1 segundo' },
            { id: 'd', text: 'Usar el modelo más grande para saludar' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m5-2',
          prompt: '¿Qué datos nunca deben pegarse sin anonimización o sin necesidad dentro de prompts externos?',
          explanation:
            'Contraseñas, claves API, pines bancarios o datos médicos/confidenciales innecesarios deben quedar fuera de cualquier prompt.',
          multiple: false,
          options: [
            { id: 'a', text: 'Contraseñas, claves API, datos bancarios o información confidencial innecesaria' },
            { id: 'b', text: 'Tu horario de atención pública' },
            { id: 'c', text: 'Las preguntas frecuentes de tu sitio web' },
            { id: 'd', text: 'Los nombres de columnas como "Prioridad" o "Servicio"' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-5-1',
          title: '5.1 Seguridad, control de costos y checklist previo a lanzamiento',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Blinda tu sistema final aplicando mínimo privilegio, topes de consumo, filtros anti-bucles y rutas de respaldo.',
          content:
            '<h3>Automatiza con control de ingeniería</h3>' +
            '<p>Antes de pasar cualquier proyecto final a uso diario, verifica estas cuatro salvaguardas:</p>' +
            '<ul>' +
            '<li><strong>Filtro anti-bucles:</strong> si lees y respondes en el mismo canal (Gmail/WhatsApp), excluye tus propios mensajes salientes.</li>' +
            '<li><strong>Mínimo privilegio y privacidad:</strong> comparte solo la carpeta o tabla exacta necesaria y jamás incluyas claves o pines en prompts.</li>' +
            '<li><strong>Topes de consumo:</strong> fija alertas mensuales en OpenAI / Google AI Studio y límites de operaciones en Make / n8n.</li>' +
            '<li><strong>Ruta de respaldo:</strong> ante error de red o JSON incompleto, notifica al responsable en lugar de enviar un mensaje roto.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-5-2',
          title: '5.2 Arquitecto de Proyecto Final: Auditoría de 6 capas antes de lanzar',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Ensambla la arquitectura completa de tu Proyecto Final, supera la auditoría automática y genera tu Ficha Técnica lista para entregar.',
          content:
            '<h3>Diseña y audita tu sistema autónomo integrador</h3>' +
            '<p>Selecciona tu dominio (Negocio, Carrera o Vida), alinea Disparador, Orquestador (Make / n8n), Motor IA (ChatGPT / Gemini), Memoria y Salvaguardas en el <strong>Simulador 5 (Proyecto Final)</strong> para generar tu Ficha Técnica aprobada:</p>' +
            '<p>[[simulador:proyecto-final-ia]]</p>',
        },
        {
          id: 'les-ia-5-3',
          title: '5.3 Entrega Final Integradora y Certificación DB Academy R.D',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Sube tu Ficha Técnica generada junto con la evidencia de tus pruebas y aprueba el examen del Módulo 5 para obtener tu certificado.',
          content:
            '<h3>Culmina tu sistema de agentes sin código</h3>' +
            '<p>Copia la Ficha Técnica validada en el simulador anterior, adjunta una captura o documento resumen de tu flujo funcionando (ChatGPT/Gemini + Make/n8n) y completa el cuestionario del Módulo 5 para emitir tu certificado verificable de DB Academy R.D.</p>',
          assignmentConfig: {
            enabled: true,
            title: 'Proyecto Final Integrador: Sistema de Agentes Sin Código',
            instructions:
              'Entrega tu ficha final generada en el Simulador 5 (PDF, DOCX o captura) detallando el flujo completo, salvaguardas activas y ahorro semanal estimado.',
            maxScore: 100,
            allowedFileTypes: '.pdf,.docx,.png,.jpg,.jpeg',
          },
        },
      ],
    },
  ],
};
