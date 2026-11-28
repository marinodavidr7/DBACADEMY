import type { Course } from '../types';

export const AI_AGENTS_COURSE: Course = {
  id: 'agentes-ia-sin-codigo-01',
  title: 'Agentes de IA a Tu Alcance: Automatiza Tu Negocio, Tu Carrera y Tu Vida — Sin Código',
  subtitle:
    'Aprende a diseñar, conectar y supervisar agentes autónomos con ChatGPT, Gemini, Make y n8n visual sin escribir una sola línea de código.',
  description:
    'Curso práctico diseñado para emprendedores, profesionales y estudiantes que desean pasar de simples chats con IA a sistemas automatizados que atienden prospectos, organizan documentos, impulsan tu carrera y ordenan tu agenda diaria usando herramientas visuales sin código (ChatGPT Custom GPTs, Gemini Gems, Make y n8n).',
  category: 'IA y Automatización',
  level: 'beginner',
  priceCents: 0,
  currency: 'DOP',
  coverImage: '/assets/images/cover_ai_agents_nocode_1795880879048.jpg',
  instructorId: 'platform-faculty',
  instructorName: 'Equipo DB Academy',
  published: true,
  technologies: ['Make', 'n8n', 'ChatGPT', 'Gemini', 'Agentes IA', 'Automatización'],
  tags: ['sin-codigo', 'agentes-ia', 'automatizacion'],
  modulesCount: 5,
  totalLessons: 15,
  modules: [
    {
      id: 'mod-ia-1',
      title: 'MÓDULO 1 — DE CHATBOTS A AGENTES AUTÓNOMOS',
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
            'Entiende el salto mental de hacer preguntas sueltas a delegar procesos completos en tres niveles de automatización.',
          content:
            '<h3>Tres niveles de trabajo con Inteligencia Artificial</h3>' +
            '<p>La mayoría de usuarios se queda en el <strong>Nivel 1 (Chat puntual)</strong>: abre ChatGPT o Gemini, pega un texto y copia la respuesta manualmente. Un verdadero <strong>Agente de IA</strong> sube al Nivel 3 porque opera con un ciclo continuo: <em>Percibir → Decidir → Actuar → Verificar</em>.</p>' +
            '<ul>' +
            '<li><strong>Chatbot tradicional:</strong> sigue un árbol rígido de botones (“Presiona 1 para ventas”). Si sales del guion, falla.</li>' +
            '<li><strong>Asistente conversacional (Custom GPT / Gemini Gem):</strong> entiende lenguaje natural, recuerda instrucciones permanentes y consulta archivos propios.</li>' +
            '<li><strong>Agente autónomo (Make / n8n + LLM):</strong> se dispara solo ante un evento (nuevo correo, formulario o mensaje de WhatsApp), razona con IA, consulta una base de datos y ejecuta acciones en tus apps.</li>' +
            '</ul>' +
            '<p>No necesitas saber programar: las plataformas visuales reemplazan el código por bloques conectados con flechas.</p>',
        },
        {
          id: 'les-ia-1-2',
          title: '1.2 Anatomía de 5 pilares: Rol, Contexto, Reglas, Memoria y Herramientas',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Diseña agentes confiables ensamblando los cinco bloques esenciales y valídalos en el simulador interactivo.',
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
            '<p>Pon en práctica estos 5 pilares ahora mismo configurando y probando un agente en el laboratorio interactivo:</p>' +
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
      title: 'MÓDULO 2 — TU PRIMER AGENTE PERSONAL (VIDA Y CARRERA)',
      durationMinutes: 60,
      quizEnabled: true,
      quizQuestion: '¿Cuál es la ventaja principal de crear un Custom GPT o un Gemini Gem frente a un chat normal?',
      quizOptions: [
        'Conserva instrucciones permanentes, tono, reglas y archivos de referencia reutilizables en cada sesión',
        'Cobra una suscripción por cada mensaje al cliente',
        'Reemplaza completamente a Google Sheets y Calendar sin integraciones',
        'Solo sirve para generar imágenes artísticas',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m2-1',
          prompt: 'Al diseñar un agente de carrera para mejorar tu CV, ¿qué regla crítica debes incluir?',
          explanation:
            'Un agente ético y útil jamás debe inventar certificaciones o empleos falsos; debe resaltar logros reales cuantificados alineados a la vacante.',
          multiple: false,
          options: [
            { id: 'a', text: 'Prohibir que invente logros o experiencia que no estén en tu historial real' },
            { id: 'b', text: 'Pedirle que agregue 5 años ficticios para pasar filtros' },
            { id: 'c', text: 'Eliminar todas las métricas numéricas del CV' },
            { id: 'd', text: 'Usar siempre un formato único sin leer la oferta laboral' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m2-2',
          prompt: '¿Qué diferencia práctica destaca al combinar ChatGPT y Gemini en tu flujo personal?',
          explanation:
            'Gemini destaca en integración nativa con Google Workspace (Docs, Drive, Gmail) y ventanas largas de contexto, mientras ChatGPT ofrece gran control de formato estructurado y Custom GPTs.',
          multiple: false,
          options: [
            { id: 'a', text: 'Gemini se integra naturalmente con Docs/Drive/Gmail y ChatGPT brilla en GPTs y JSON estructurado' },
            { id: 'b', text: 'Ninguno de los dos entiende instrucciones en español' },
            { id: 'c', text: 'Gemini solo funciona sin conexión a internet' },
            { id: 'd', text: 'ChatGPT no permite subir documentos de referencia' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-2-1',
          title: '2.1 Custom GPTs en ChatGPT y Gems en Gemini paso a paso',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Crea asistentes reutilizables en menos de 10 minutos cargando tus propias guías, plantillas y criterios.',
          content:
            '<h3>De repetir prompts a tener especialistas guardados</h3>' +
            '<p>Tanto los <strong>Custom GPTs</strong> de ChatGPT como los <strong>Gems</strong> de Gemini te permiten guardar un bloque maestro de instrucciones junto con documentos PDF o tablas de referencia.</p>' +
            '<ul>' +
            '<li><strong>En ChatGPT (Custom GPTs):</strong> configura Nombre, Instrucciones (tus 5 pilares), Inicia-conversaciones y Base de Conocimiento (ej. tu tarifario o manual de marca).</li>' +
            '<li><strong>En Gemini (Gems):</strong> aprovecha la conexión directa con Google Drive y Docs para resumir carpetas extensas, minutas y hojas sin exportar archivos constantemente.</li>' +
            '</ul>' +
            '<p>Consejo práctico: termina tus instrucciones con una sección llamada <em>“Preguntas antes de empezar”</em> para que el agente pida cualquier dato faltante antes de generar un resultado genérico.</p>',
        },
        {
          id: 'les-ia-2-2',
          title: '2.2 Agente de Carrera: CV adaptado, cartas y entrevistas simuladas',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Construye un coach profesional que detecta palabras clave de vacantes y entrena tus respuestas en formato STAR.',
          content:
            '<h3>Tu agente personal de crecimiento profesional</h3>' +
            '<p>Enviar el mismo currículum a 40 ofertas reduce tus posibilidades frente a sistemas de filtrado (ATS). Con un Gem o GPT dedicado puedes automatizar el análisis en 3 pasos:</p>' +
            '<ol>' +
            '<li><strong>Entrada:</strong> entregas tu perfil maestro (logros reales) + el texto de la vacante objetivo.</li>' +
            '<li><strong>Diagnóstico honesto:</strong> el agente construye una tabla con requisitos cumplidos, brechas y palabras clave exactas.</li>' +
            '<li><strong>Simulador de entrevista:</strong> te hace 5 preguntas difíciles basadas en tus brechas y evalúa tus respuestas bajo la estructura <em>Situación → Tarea → Acción → Resultado</em>.</li>' +
            '</ol>',
        },
        {
          id: 'les-ia-2-3',
          title: '2.3 Agente de Vida y Estudio: Resúmenes accionables y agenda',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Transforma notas dispersas, libros o reuniones en listas de prioridades semanales con fechas claras.',
          content:
            '<h3>Ordena tu semana sin fricción</h3>' +
            '<p>Un agente personal eficaz no solo resume: convierte información cruda en decisiones concretas.</p>' +
            '<ul>' +
            '<li><strong>Extractor de minutas:</strong> separa <em>Decisiones tomadas</em> de <em>Pendientes por responsable y fecha</em>. Si falta una fecha, debe etiquetarla como <code>Fecha por definir</code> en lugar de inventarla.</li>' +
            '<li><strong>Tutor de estudio activo:</strong> pídele que convierta cualquier PDF o clase en 5 tarjetas de repaso y un caso práctico aplicado a tu trabajo actual.</li>' +
            '</ul>',
        },
      ],
    },
    {
      id: 'mod-ia-3',
      title: 'MÓDULO 3 — FLUJOS VISUALES SIN CÓDIGO (MAKE Y N8N)',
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
          id: 'q-ia-m3-1',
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
          id: 'q-ia-m3-2',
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
          id: 'les-ia-3-1',
          title: '3.1 Webhooks, Triggers y conectores: Conecta tus apps en minutos',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Comprende cómo Make y n8n escuchan eventos en tiempo real (formularios, Gmail, Drive, Cron) y pasan datos entre módulos.',
          content:
            '<h3>La columna vertebral de la automatización visual</h3>' +
            '<p>En herramientas como <strong>Make</strong> y <strong>n8n</strong>, todo flujo automático sigue una cadena de bloques conectados:</p>' +
            '<ul>' +
            '<li><strong>Disparador (Trigger):</strong> el evento que inicia el flujo (un Webhook al enviarse un formulario, un nuevo correo en Gmail, un archivo en Drive o un reloj Cron cada mañana).</li>' +
            '<li><strong>Módulos intermedios:</strong> transforman datos, consultan hojas de cálculo o llaman a ChatGPT / Gemini mediante tu API o conector visual.</li>' +
            '<li><strong>Acciones finales:</strong> crean filas en Sheets, agendan en Calendar o envían alertas por WhatsApp/Slack.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-3-2',
          title: '3.2 Routers, filtros condicionales y JSON sin programar',
          durationMinutes: 35,
          type: 'text',
          status: 'published',
          summary:
            'Domina la lógica condicional y el paso de datos estructurados entre nodos completando los 10 retos del simulador de flujos.',
          content:
            '<h3>Piensa en flujos: conecta Trigger, IA, Lógica y Acción</h3>' +
            '<p>Cuando un módulo de ChatGPT o Gemini devuelve un texto largo, el siguiente bloque no sabe qué parte es el nombre y qué parte es el total. Por eso solicitamos salida estructurada en <code>JSON</code> y colocamos <strong>Filtros</strong> o <strong>Routers</strong> para decidir la ruta correcta.</p>' +
            '<p>Completa ahora los <strong>10 retos interactivos de Make y n8n</strong> para entrenar tu criterio conectando disparadores, cerebros IA, filtros/memoria y acciones reales:</p>' +
            '<p>[[simulador:flujo-agentes-nocode]]</p>',
        },
        {
          id: 'les-ia-3-3',
          title: '3.3 Memoria en Google Sheets / Airtable y manejo de errores',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Evita agentes amnésicos guardando contexto por usuario y añadiendo rutas de reintento ante fallos temporales.',
          content:
            '<h3>Dale memoria persistente y resiliencia a tus flujos</h3>' +
            '<p>En un flujo automatizado cada ejecución empieza desde cero, a menos que conectes una memoria externa:</p>' +
            '<ol>' +
            '<li><strong>Lectura previa (Lookup):</strong> antes de llamar a ChatGPT o Gemini, busca en Google Sheets o Airtable las últimas 3 interacciones asociadas al teléfono o correo del cliente.</li>' +
            '<li><strong>Escritura posterior:</strong> al enviar la respuesta, registra la nueva interacción con fecha y resumen.</li>' +
            '<li><strong>Manejo de errores (Error Handler):</strong> configura un reintento automático si una API tarda en responder y una notificación al administrador si un JSON llega incompleto.</li>' +
            '</ol>',
        },
      ],
    },
    {
      id: 'mod-ia-4',
      title: 'MÓDULO 4 — AGENTES PARA TU NEGOCIO (VENTAS, SOPORTE Y CRM)',
      durationMinutes: 70,
      quizEnabled: true,
      quizQuestion: '¿Qué combinación de nodos hace seguro a un agente de soporte al cliente en producción?',
      quizOptions: [
        'Base de conocimiento verificada + umbral de confianza + escalado automático a un agente humano',
        'Permitir que invente promociones si no encuentra respuesta',
        'Eliminar todo registro en CRM para ahorrar espacio',
        'Responder en menos de 1 segundo sin leer el mensaje completo',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m4-1',
          prompt: 'En un agente comercial de WhatsApp, ¿qué debes guardar en Google Sheets o CRM tras calificar al prospecto?',
          explanation:
            'Guardar nombre, contacto, necesidad, nivel de urgencia y siguiente acción permite que el equipo de ventas cierre el trato con contexto completo.',
          multiple: false,
          options: [
            { id: 'a', text: 'Contacto, necesidad detectada, presupuesto/prioridad y siguiente paso sugerido' },
            { id: 'b', text: 'Únicamente la hora del saludo inicial' },
            { id: 'c', text: 'Las claves privadas del administrador' },
            { id: 'd', text: 'No hace falta guardar nada si ya respondió el bot' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-4-1',
          title: '4.1 Agente de atención y calificación de leads en WhatsApp y correo',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Diseña un recepcionista digital disponible 24/7 que responde con tu catálogo real y clasifica leads calientes.',
          content:
            '<h3>Califica prospectos mientras duermes sin sonar robótico</h3>' +
            '<p>Un buen agente comercial no intenta cerrar ventas complejas a la fuerza: resuelve dudas frecuentes con tu lista oficial de servicios, identifica tamaño de necesidad y agenda o escala al vendedor indicado.</p>' +
            '<ul>' +
            '<li><strong>Paso 1:</strong> Webhook recibe consulta de WhatsApp o formulario web.</li>' +
            '<li><strong>Paso 2:</strong> Se inyectan tus precios/horarios oficiales desde Google Sheets (así nunca se desactualizan).</li>' +
            '<li><strong>Paso 3:</strong> El nodo IA responde brevemente y devuelve un bloque JSON paralelo con <code>prioridad</code> y <code>servicio_interes</code> para el CRM.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-4-2',
          title: '4.2 Cotizaciones automáticas, facturas y seguimiento CRM',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Conecta lectura de comprobantes, generación de borradores de propuesta y recordatorios de seguimiento.',
          content:
            '<h3>Ahorra horas administrativas cada semana</h3>' +
            '<p>Los cuellos de botella en pequeños negocios suelen estar en el seguimiento lento:</p>' +
            '<ul>' +
            '<li><strong>Cotizador asistido:</strong> toma los ítems solicitados, aplica tu tabla real de tarifas en Sheets y genera un borrador listo para aprobar con un clic antes de enviar.</li>' +
            '<li><strong>Extractor de gastos:</strong> envía fotos o PDFs de facturas a Drive para que Gemini extraiga proveedor, fecha e impuesto directamente al libro contable.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-4-3',
          title: '4.3 Práctica de Negocio: Diseña tu agente comercial de punta a punta',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Entrega el mapa visual (disparador, prompt, reglas, memoria y acción) de un agente aplicado a tu negocio o empleo.',
          content:
            '<h3>Actividad práctica entregable</h3>' +
            '<p>Documenta en una página o diagrama (PDF, Word o captura de tu flujo en Make/n8n) un agente completo para tu negocio o área de trabajo especificando:</p>' +
            '<ol>' +
            '<li>El disparador inicial y qué datos recibe.</li>' +
            '<li>Las instrucciones y 2 guardrails obligatorios.</li>' +
            '<li>Dónde guarda memoria (Sheets/Notion/CRM) y cuándo escala a un humano.</li>' +
            '</ol>',
          assignmentConfig: {
            enabled: true,
            title: 'Blueprint de Agente Comercial sin Código',
            instructions:
              'Sube un documento PDF, DOCX o imagen con el diseño de los 5 pilares y el diagrama de nodos (Trigger → IA → Filtro → Acción) de tu agente de negocio.',
            maxScore: 100,
            allowedFileTypes: '.pdf,.docx,.png,.jpg,.jpeg',
          },
        },
      ],
    },
    {
      id: 'mod-ia-5',
      title: 'MÓDULO 5 — SEGURIDAD, COSTOS Y PROYECTO FINAL',
      durationMinutes: 60,
      quizEnabled: true,
      quizQuestion: '¿Cuál es la mejor práctica antes de dejar un agente enviando correos o cotizaciones automáticamente a clientes?',
      quizOptions: [
        'Probarlo primero en modo borrador o supervisión humana (Human-in-the-Loop) con casos reales y límite de gasto',
        'Activarlo directo a toda la base de clientes sin pruebas previas',
        'Compartir tus llaves de API públicamente en el sitio web',
        'Quitar todas las validaciones de formato para que nunca falle',
      ],
      quizCorrectIndex: 0,
      questions: [
        {
          id: 'q-ia-m5-1',
          prompt: '¿Cómo mantienes bajos los costos al operar agentes en Make o n8n?',
          explanation:
            'Filtrar correos vacíos/spam antes del nodo IA, usar modelos rápidos/económicos para clasificación y reservar modelos pesados solo para análisis complejos reduce hasta 80% el gasto.',
          multiple: false,
          options: [
            { id: 'a', text: 'Filtrar eventos irrelevantes antes de llamar a la IA y usar modelos ligeros para tareas simples' },
            { id: 'b', text: 'Enviar toda la base de datos histórica en cada ejecución' },
            { id: 'c', text: 'Ejecutar el flujo cada segundo aunque no haya cambios' },
            { id: 'd', text: 'Usar siempre el modelo más costoso para responder "Gracias"' },
          ],
          correctIndexes: [0],
        },
        {
          id: 'q-ia-m5-2',
          prompt: '¿Qué datos nunca deben enviarse sin necesidad o anonimización a prompts externos?',
          explanation:
            'Debemos proteger contraseñas, tokens privados, números de tarjeta y datos médicos/sensibles innecesarios para la tarea.',
          multiple: false,
          options: [
            { id: 'a', text: 'Contraseñas, claves API, datos bancarios o información confidencial innecesaria' },
            { id: 'b', text: 'El nombre público de tu servicio o horario comercial' },
            { id: 'c', text: 'Las preguntas frecuentes de tu sitio web' },
            { id: 'd', text: 'Las etiquetas de columnas como "Nombre" y "Estado"' },
          ],
          correctIndexes: [0],
        },
      ],
      lessons: [
        {
          id: 'les-ia-5-1',
          title: '5.1 Guardrails antialucinación, escalado humano y privacidad',
          durationMinutes: 20,
          type: 'text',
          status: 'published',
          summary:
            'Aplica listas de verificación de seguridad, modo Human-in-the-Loop y cuidado de datos sensibles.',
          content:
            '<h3>Automatiza con tranquilidad</h3>' +
            '<p>La diferencia entre un experimento curioso y un agente profesional es el control de riesgos:</p>' +
            '<ul>' +
            '<li><strong>Human-in-the-Loop:</strong> durante las primeras semanas, configura tu flujo para crear borradores en Gmail o pedir confirmación por WhatsApp/Telegram antes de responder a clientes externos.</li>' +
            '<li><strong>Principio de mínimo privilegio:</strong> conecta solo la hoja o carpeta exacta que el agente necesita, nunca todo tu Google Drive raíz.</li>' +
            '<li><strong>Cero secretos en prompts:</strong> nunca pegues contraseñas, pines bancarios o claves dentro del texto del prompt.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-5-2',
          title: '5.2 Control de costos, elección de modelos y mantenimiento',
          durationMinutes: 15,
          type: 'text',
          status: 'published',
          summary:
            'Aprende a estimar tokens, filtrar ruido antes de llamar a la IA y evitar bucles infinitos.',
          content:
            '<h3>Optimiza tu presupuesto en ChatGPT, Gemini, Make y n8n</h3>' +
            '<ul>' +
            '<li><strong>Filtra antes de pensar:</strong> coloca un filtro simple (<code>asunto contiene</code>, <code>mensaje no vacío</code>) <em>antes</em> del módulo de IA para no gastar tokens ni operaciones en spam.</li>' +
            '<li><strong>Evita bucles infinitos:</strong> si un flujo responde correos y se dispara al llegar un correo, excluye tu propia dirección remitente en el filtro inicial.</li>' +
            '<li><strong>Establece topes de consumo:</strong> activa alertas de presupuesto mensual en OpenAI/Google AI Studio y límites de operaciones en Make/n8n.</li>' +
            '</ul>',
        },
        {
          id: 'les-ia-5-3',
          title: '5.3 Proyecto Final Integrador: Lanza tu sistema autónomo',
          durationMinutes: 25,
          type: 'text',
          status: 'published',
          summary:
            'Integra lo aprendido en un proyecto final aplicable a tu negocio, carrera o rutina diaria y obtén tu certificación.',
          content:
            '<h3>Tu sistema de agentes funcionando</h3>' +
            '<p>Para culminar el programa, selecciona una automatización de alto impacto (Negocio, Carrera o Vida) que haya superado pruebas reales y entrega tu ficha técnica final junto con el cuestionario del Módulo 5 para emitir tu certificado verificable de DB Academy.</p>',
          assignmentConfig: {
            enabled: true,
            title: 'Proyecto Final: Sistema de Agentes Sin Código',
            instructions:
              'Entrega tu ficha final (PDF/DOCX/captura) describiendo el flujo elegido (ChatGPT/Gemini + Make/n8n), casos límite probados y el ahorro semanal estimado.',
            maxScore: 100,
            allowedFileTypes: '.pdf,.docx,.png,.jpg,.jpeg',
          },
        },
      ],
    },
  ],
};
