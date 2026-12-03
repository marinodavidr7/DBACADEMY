export type PinIcon = 'personal' | 'organizational' | 'government' | 'shield' | 'lock' | 'network' | 'building' | 'people';

export interface LessonPin {
  id: string;
  title: string;
  icon: PinIcon;
  text: string;
}

export interface LessonPinsConfig {
  type: 'pins';
  title?: string;
  instruction?: string;
  pins: LessonPin[];
}

export interface LessonInlineQuestion {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface LessonInlineQuizConfig {
  type: 'inline-quiz';
  title?: string;
  questions: LessonInlineQuestion[];
  timerSeconds?: number;
}

export interface DiagramFace {
  id: string;
  title: string;
  color: string;
  text: string;
  example?: string;
}

export interface LessonDiagramConfig {
  type: 'diagram';
  variant: 'mccumber-cube' | 'three-faces';
  title?: string;
  instruction?: string;
  faces: DiagramFace[];
}

export interface GuidedLabStep {
  id: string;
  title: string;
  instruction: string;
  checkLabel?: string;
}

export interface GuidedLabSubmissionConfig {
  enabled: boolean;
  title?: string;
  instructions?: string;
  allowedFileTypes?: string;
  maxScore?: number;
}

export interface LessonGuidedLabConfig {
  type: 'guided-lab';
  title?: string;
  objective?: string;
  steps: GuidedLabStep[];
  submission?: GuidedLabSubmissionConfig;
}

export interface HotspotConfigItem {
  id: string;
  title: string;
  text: string;
  x: number;
  y: number;
  image?: string;
  imageAlt?: string;
}

export interface LessonHotspotConfig {
  type: 'hotspot';
  title?: string;
  instruction?: string;
  image: string;
  imageAlt?: string;
  hotspots: HotspotConfigItem[];
}

export interface NarrativeSlideConfig {
  id: string;
  image?: string;
  imageAlt?: string;
  caption?: string;
  text?: string;
  videoUrl?: string;
  audioUrl?: string;
}

export interface LessonNarrativeConfig {
  type: 'narrative';
  title?: string;
  slides: NarrativeSlideConfig[];
}

export interface FlipCardConfigItem {
  id: string;
  front: string;
  back: string;
  frontLabel?: string;
  backLabel?: string;
}

export interface LessonFlipCardsConfig {
  type: 'flip-cards';
  title?: string;
  cards: FlipCardConfigItem[];
}

export type LessonInteraction = LessonPinsConfig | LessonInlineQuizConfig | LessonDiagramConfig | LessonGuidedLabConfig | LessonHotspotConfig | LessonNarrativeConfig | LessonFlipCardsConfig;

export interface LessonInteractionConfig {
  courseId: string;
  lessonId: string;
  /** Where to insert: 'before-content' | 'after-content' | 'replace-minievaluacion' */
  placement: 'before-content' | 'after-content' | 'replace-minievaluacion';
  interaction: LessonInteraction;
}

// Config estática para lecciones que aún no tienen el token en Markdown.
// Se puede migrar al contenido de la lección más adelante sin cambiar el reproductor.
export const LESSON_INTERACTIONS: LessonInteractionConfig[] = [
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic1-l1',
    placement: 'before-content',
    interaction: {
      type: 'pins',
      title: 'Los tres niveles de protección',
      instruction: 'Selecciona los íconos de los pines para obtener más información sobre los tres niveles de protección.',
      pins: [
        {
          id: 'personal',
          title: 'Personal',
          icon: 'personal',
          text: 'A nivel personal, debe proteger su identidad, sus datos y sus dispositivos informáticos.',
        },
        {
          id: 'organizacional',
          title: 'Organizacional',
          icon: 'organizational',
          text: 'A nivel corporativo, es responsabilidad de todos proteger la reputación, los datos y los clientes de la organización.',
        },
        {
          id: 'gobierno',
          title: 'Gobierno',
          icon: 'government',
          text: 'A medida que se recopila y comparte más información digital, su protección se vuelve aún más vital a nivel gubernamental, donde la seguridad nacional, la estabilidad económica y la seguridad y el bienestar de los ciudadanos están en juego.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic1-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación',
      questions: [
        {
          id: 'ic1-l1-q1',
          prompt: '¿Qué significan las siglas CIA en ciberseguridad?',
          options: [
            { id: 'a', text: 'Control, Inspección y Acceso' },
            { id: 'b', text: 'Confidencialidad, Integridad y Disponibilidad' },
            { id: 'c', text: 'Cifrado, Identidad y Autenticación' },
            { id: 'd', text: 'Conexión, Internet y Archivos' },
          ],
          correctOptionId: 'b',
          explanation: 'La tríada CIA representa Confidencialidad, Integridad y Disponibilidad: los tres principios básicos que protege la ciberseguridad.',
        },
        {
          id: 'ic1-l1-q2',
          prompt: '¿Qué principio se rompe si alguien cambia el precio de un producto en el sistema?',
          options: [
            { id: 'a', text: 'La confidencialidad' },
            { id: 'b', text: 'La disponibilidad' },
            { id: 'c', text: 'La integridad' },
            { id: 'd', text: 'La autenticación' },
          ],
          correctOptionId: 'c',
          explanation: 'La integridad se rompe cuando la información es alterada sin permiso. Cambiar un precio sin autorización afecta la integridad de los datos.',
        },
        {
          id: 'ic1-l1-q3',
          prompt: '¿Qué principio se rompe si el sistema de reservas de un hotel deja de funcionar por un ataque?',
          options: [
            { id: 'a', text: 'La disponibilidad' },
            { id: 'b', text: 'La confidencialidad' },
            { id: 'c', text: 'La integridad' },
            { id: 'd', text: 'La trazabilidad' },
          ],
          correctOptionId: 'a',
          explanation: 'La disponibilidad se rompe cuando la información o el sistema no está accesible cuando se necesita. Un sistema caído por ataque es un problema de disponibilidad.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic1-l1',
    placement: 'after-content',
    interaction: {
      type: 'guided-lab',
      title: 'Laboratorio guiado: La tríada CIA en tu entorno',
      objective: 'Aplicar confidencialidad, integridad y disponibilidad a un caso cotidiano.',
      steps: [
        { id: 's1', title: 'Elige un negocio cercano', instruction: 'Piensa en una farmacia, colmado o taller de tu barrio. Escríbelo en tus notas.', checkLabel: 'Negocio elegido' },
        { id: 's2', title: 'Identifica confidencialidad', instruction: 'Escribe un ejemplo de información que solo ciertas personas deben ver (por ejemplo, recetas o datos de clientes).', checkLabel: 'Confidencialidad identificada' },
        { id: 's3', title: 'Identifica integridad', instruction: 'Escribe un ejemplo de información que no debe alterarse sin permiso (por ejemplo, precios o dosis).', checkLabel: 'Integridad identificada' },
        { id: 's4', title: 'Identifica disponibilidad', instruction: 'Escribe un ejemplo de sistema o información que debe estar disponible cuando se necesita (por ejemplo, sistema de ventas).', checkLabel: 'Disponibilidad identificada' },
      ],
      submission: {
        enabled: true,
        title: 'Entrega del laboratorio',
        instructions: 'Redacta tus respuestas en un documento Word (.doc o .docx) con los 4 pasos del laboratorio y súbelo para que el maestro lo corrija. También puedes enviar PDF.',
        allowedFileTypes: '.doc,.docx,.pdf',
        maxScore: 100,
      },
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic1-l12',
    placement: 'after-content',
    interaction: {
      type: 'diagram',
      variant: 'three-faces',
      title: 'Cubo de McCumber: los tres principios',
      instruction: 'Haz clic en cada cara para ver su explicación y un ejemplo.',
      faces: [
        {
          id: 'confidencialidad',
          title: 'Confidencialidad',
          color: '#2563eb',
          text: 'Solo las personas autorizadas pueden ver la información.',
          example: 'Ejemplo: la lista de precios de compra de una ferretería no debe verla la competencia.',
        },
        {
          id: 'integridad',
          title: 'Integridad',
          color: '#059669',
          text: 'La información no debe ser alterada sin permiso.',
          example: 'Ejemplo: que nadie cambie el precio de un repuesto en el sistema de un taller mecánico.',
        },
        {
          id: 'disponibilidad',
          title: 'Disponibilidad',
          color: '#d97706',
          text: 'La información debe estar accesible cuando se necesita.',
          example: 'Ejemplo: que el sistema de reservas de un hotel no se caiga en temporada alta.',
        },
      ],
    },
  },
  // M0 - Gráfico caliente + Tarjeta invertida
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic0-l1',
    placement: 'after-content',
    interaction: {
      type: 'hotspot',
      title: 'Gráfico caliente: datos en negocios dominicanos',
      instruction: 'Selecciona los pines para ver cómo cada tipo de negocio maneja datos digitales.',
      image: 'https://drive.google.com/uc?export=view&id=1toqDzcddvKVYE0XQQ4Lvh2SprWSzXjLz',
      imageAlt: 'Tres ciudades de RD y qué datos maneja cada negocio',
      hotspots: [
        { id: 'sd', title: 'Santo Domingo', text: 'La farmacia de barrio cobra con tarjeta y guarda recetas en un sistema. Cada dato guardado es un blanco.', x: 30, y: 21 },
        { id: 'sti', title: 'Santiago', text: 'Negocios locales venden por WhatsApp e Instagram, manejando datos de clientes, pagos y entregas.', x: 62, y: 21 },
        { id: 'pc', title: 'Punta Cana', text: 'El hotel reserva habitaciones en línea y guarda pasaportes de sus huéspedes. Proteger esos datos es crítico.', x: 94, y: 21 },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic0-l1',
    placement: 'after-content',
    interaction: {
      type: 'flip-cards',
      title: 'Tarjetas invertidas: mitos y realidades',
      cards: [
        { id: 'm0f1', front: '“A mí no me van a hackear”', back: 'MAL. Los ataques automatizados buscan cualquier víctima, no solo grandes empresas.', frontLabel: 'Mito', backLabel: 'Realidad' },
        { id: 'm0f2', front: '“La ciberseguridad es solo para técnicos”', back: 'MAL. Es un hábito diario: contraseñas, actualizaciones y cuidado con enlaces.', frontLabel: 'Mito', backLabel: 'Realidad' },
        { id: 'm0f3', front: '“Mi negocio es pequeño, no tengo datos valiosos”', back: 'MAL. Datos de clientes, pagos y contraseñas tienen valor para los delincuentes.', frontLabel: 'Mito', backLabel: 'Realidad' },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic0-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Tu camino en la ciberseguridad',
      timerSeconds: 45,
      questions: [
        {
          id: 'ic0-l1-q1',
          prompt: '¿Cuál es el costo promedio aproximado de una violación de datos a nivel mundial?',
          options: [
            { id: 'a', text: 'Más de 4 millones de dólares' },
            { id: 'b', text: 'Menos de 10,000 dólares' },
            { id: 'c', text: 'Exactamente 1 millón de dólares' },
            { id: 'd', text: 'No hay costo registrado' },
          ],
          correctOptionId: 'a',
          explanation: 'Según IBM (Cost of a Data Breach), el costo promedio superó los 4 millones de dólares en los últimos años.',
        },
        {
          id: 'ic0-l1-q2',
          prompt: '¿Este curso entrega certificación oficial de Cisco?',
          options: [
            { id: 'a', text: 'Sí, certificación oficial de Cisco Networking Academy' },
            { id: 'b', text: 'No; es un curso de DB Academy R.D basado en el temario de NetAcad' },
            { id: 'c', text: 'Sí, pero solo en República Dominicana' },
            { id: 'd', text: 'No entrega ninguna formación' },
          ],
          correctOptionId: 'b',
          explanation: 'Es una formación de DB Academy R.D basada en el temario de Cisco Networking Academy; no es un curso oficial ni entrega certificación de Cisco.',
        },
        {
          id: 'ic0-l1-q3',
          prompt: '¿Por dónde entra la mayoría de los ciberataques?',
          options: [
            { id: 'a', text: 'Por fallas de hardware' },
            { id: 'b', text: 'Por cortes de electricidad' },
            { id: 'c', text: 'Por las personas, con engaños como el phishing' },
            { id: 'd', text: 'Por virus que vienen en CDs' },
          ],
          correctOptionId: 'c',
          explanation: 'La mayoría de los ataques entran por las personas mediante engaños (phishing, ingeniería social), no por código complejo.',
        },
        {
          id: 'ic0-l1-q4',
          prompt: '¿Qué tipo de negocios dominicanos se mencionan como ejemplos en la lección?',
          options: [
            { id: 'a', text: 'Solo bancos grandes' },
            { id: 'b', text: 'Farmacia de barrio, hotel y tienda de celulares' },
            { id: 'c', text: 'Únicamente gobiernos' },
            { id: 'd', text: 'Solo empresas de tecnología' },
          ],
          correctOptionId: 'b',
          explanation: 'Se mencionan ejemplos como la farmacia de barrio (recetas y pagos), un hotel en Punta Cana (reservas y pasaportes) y tiendas de celulares que venden por WhatsApp e Instagram.',
        },
        {
          id: 'ic0-l1-q5',
          prompt: 'Al terminar el curso, ¿cuál es el objetivo principal?',
          options: [
            { id: 'a', text: 'Convertirte en hacker profesional' },
            { id: 'b', text: 'Reconocer ataques comunes y proteger cuentas y negocios para evitar que el hacker tenga éxito' },
            { id: 'c', text: 'Aprender a programar malware' },
            { id: 'd', text: 'Sustituir a los técnicos de TI' },
          ],
          correctOptionId: 'b',
          explanation: 'El objetivo es que sepas reconocer ataques (phishing, ransomware, ingeniería social), proteger tus cuentas y las de tu negocio, y saber qué hacer ante un incidente.',
        },
      ],
    },
  },
  // M2
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic2-l1',
    placement: 'after-content',
    interaction: {
      type: 'hotspot',
      title: 'Gráfico caliente: tipos de malware',
      instruction: 'Selecciona los pines para conocer cómo actúa cada tipo de malware.',
      image: 'https://drive.google.com/uc?export=view&id=1736X49iTISaWM4AFKdmCPohghJ_a9ScZ',
      imageAlt: 'Tabla de los 7 tipos de malware',
      hotspots: [
        { id: 'virus', title: 'Virus', text: 'Se adhiere a un archivo legítimo y necesita que alguien lo ejecute para propagarse.', x: 94, y: 27 },
        { id: 'gusano', title: 'Gusano', text: 'Se copia solo por la red, sin ayuda de nadie, como Stuxnet.', x: 94, y: 32.5 },
        { id: 'troyano', title: 'Troyano', text: 'Se disfraza de programa útil y abre una puerta trasera.', x: 94, y: 38 },
        { id: 'ransom', title: 'Ransomware', text: 'Cifra los archivos y pide rescate. Hoy es el malware que más dinero mueve.', x: 94, y: 43 },
        { id: 'spy', title: 'Spyware', text: 'Espía en silencio: registra teclas, roba contraseñas y vigila la actividad.', x: 94, y: 48.5 },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic2-l1',
    placement: 'after-content',
    interaction: {
      type: 'flip-cards',
      title: 'Tarjetas invertidas: conceptos clave de malware',
      cards: [
        { id: 'm2f1', front: 'Virus', back: 'Se adhiere a un archivo legítimo y necesita ejecución para propagarse.', frontLabel: 'Término', backLabel: 'Definición' },
        { id: 'm2f2', front: 'Ransomware', back: 'Cifra archivos y pide rescate; pagar no garantiza recuperar los datos.', frontLabel: 'Término', backLabel: 'Definición' },
        { id: 'm2f3', front: 'Troyano', back: 'Se disfraza de programa útil y abre una puerta trasera al atacante.', frontLabel: 'Término', backLabel: 'Definición' },
      ],
    },
  },
  // M3
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic3-l1',
    placement: 'after-content',
    interaction: {
      type: 'hotspot',
      title: 'Gráfico caliente: lo que está en juego en tu teléfono',
      instruction: 'Selecciona cada pin para ver qué datos protege tu dispositivo.',
      image: 'https://drive.google.com/uc?export=view&id=1ErLBQrfeDlmqu-sOytebS09yhoQ0xyIu',
      imageAlt: '4 tarjetas con lo que está en juego en el teléfono',
      hotspots: [
        { id: 'banco', title: 'Banco', text: 'Tu teléfono puede ser tu banca. Sin bloqueo y respaldo, un robo puede exponer tus cuentas.', x: 23, y: 20 },
        { id: 'fotos', title: 'Fotos', text: 'Tus fotos y recuerdos personales pueden perderse o filtrarse si no hay respaldo ni protección.', x: 47, y: 20 },
        { id: 'correo', title: 'Correo', text: 'El correo da acceso a restablecer otras cuentas. Protegerlo es proteger tu identidad digital.', x: 70.5, y: 20 },
        { id: 'contactos', title: 'Contactos', text: 'Tus contactos y agenda contienen información tuya y de otras personas que también debes cuidar.', x: 94.5, y: 20 },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic3-l1',
    placement: 'after-content',
    interaction: {
      type: 'flip-cards',
      title: 'Tarjetas invertidas: hábitos de protección',
      cards: [
        { id: 'm3f1', front: 'MAL: “Tengo la misma clave de siempre”', back: 'BIEN: Usa contraseñas fuertes y distintas; activa autenticación en dos pasos.', frontLabel: 'MAL', backLabel: 'BIEN' },
        { id: 'm3f2', front: 'MAL: “No necesito respaldo”', back: 'BIEN: Haz copias de seguridad; un teléfono perdido no debe ser un desastre.', frontLabel: 'MAL', backLabel: 'BIEN' },
        { id: 'm3f3', front: 'MAL: “Mi teléfono no tiene bloqueo”', back: 'BIEN: Usa PIN, huella o rostro y configura bloqueo automático.', frontLabel: 'MAL', backLabel: 'BIEN' },
      ],
    },
  },
  // M4
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic4-l1',
    placement: 'after-content',
    interaction: {
      type: 'hotspot',
      title: 'Gráfico caliente: dispositivos de seguridad',
      instruction: 'Selecciona cada pin para ver el rol de cada dispositivo en la red.',
      image: 'https://drive.google.com/uc?export=view&id=1L-mgKEd5u2uVVwvhyjXFh_cHqBDbiEkG',
      imageAlt: 'Flujo Internet → Firewall → IDS/IPS → Proxy → red del hotel',
      hotspots: [
        { id: 'fw', title: 'Firewall', text: 'Es la puerta con guardia: decide qué tráfico entra y sale según reglas.', x: 37.5, y: 19 },
        { id: 'ids', title: 'IDS/IPS', text: 'El IDS detecta y avisa; el IPS además bloquea el ataque en el acto.', x: 56.5, y: 19 },
        { id: 'proxy', title: 'Proxy', text: 'Intermediario: filtra páginas peligrosas y registra lo que visitan los usuarios.', x: 76, y: 19 },
        { id: 'av', title: 'Antivirus corporativo', text: 'Protege cada equipo desde adentro y centraliza alertas para el administrador.', x: 95, y: 19 },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic4-l1',
    placement: 'after-content',
    interaction: {
      type: 'flip-cards',
      title: 'Tarjetas invertidas: conceptos de defensa',
      cards: [
        { id: 'm4f1', front: 'Firewall', back: 'Controla el tráfico que entra y sale según reglas de seguridad.', frontLabel: 'Término', backLabel: 'Definición' },
        { id: 'm4f2', front: 'IDS vs IPS', back: 'IDS detecta y alerta; IPS detecta y también bloquea el ataque.', frontLabel: 'Término', backLabel: 'Definición' },
        { id: 'm4f3', front: 'Defensa en profundidad', back: 'Varias capas de seguridad trabajan juntas; ninguna basta por sí sola.', frontLabel: 'Término', backLabel: 'Definición' },
      ],
    },
  },
  // M5
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic5-l1',
    placement: 'after-content',
    interaction: {
      type: 'hotspot',
      title: 'Gráfico caliente: marco legal en RD',
      instruction: 'Selecciona los pines para conocer las leyes y entidades clave.',
      image: 'https://drive.google.com/uc?export=view&id=1Y4HYr2XsIopIyAGJxu9R49vY42KBgiWS',
      imageAlt: 'Tarjetas sobre Ley 53-07, Ley 172-13 y DICAT',
      hotspots: [
        { id: 'ley5307', title: 'Ley 53-07', text: 'Ley sobre Crímenes y Delitos de Alta Tecnología (2007). Tipifica delitos informáticos y sus penas.', x: 31, y: 21 },
        { id: 'ley17213', title: 'Ley 172-13', text: 'Protege datos personales: nombre, cédula, teléfono, salud y datos financieros.', x: 62.5, y: 21 },
        { id: 'dicat', title: 'DICAT', text: 'Departamento de Investigación de Crímenes y Delitos de Alta Tecnología de la Policía Nacional.', x: 94.5, y: 21 },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic5-l1',
    placement: 'after-content',
    interaction: {
      type: 'flip-cards',
      title: 'Tarjetas invertidas: respuesta legal correcta',
      cards: [
        { id: 'm5f1', front: 'MAL: Borrar los mensajes del atacante', back: 'BIEN: Preserva evidencia. No borres mensajes, correos o registros.', frontLabel: 'MAL', backLabel: 'BIEN' },
        { id: 'm5f2', front: 'MAL: No denunciar porque “no pasa nada”', back: 'BIEN: Denuncia ante DICAT u autoridades competentes con la evidencia.', frontLabel: 'MAL', backLabel: 'BIEN' },
        { id: 'm5f3', front: 'MAL: Pagar sin documentar', back: 'BIEN: Documenta el incidente, busca asesoría y sigue el proceso legal.', frontLabel: 'MAL', backLabel: 'BIEN' },
      ],
    },
  },
  // Mini-evaluaciones Kahoot! adicionales para Ciberseguridad
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic0-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Tu camino en la ciberseguridad',
      questions: [
        {
          id: 'ic0-l1-q1',
          prompt: '¿Quién necesita aplicar hábitos básicos de ciberseguridad?',
          options: [
            { id: 'a', text: 'Solo los ingenieros de sistemas y bancos grandes' },
            { id: 'b', text: 'Cualquier persona o negocio que use celular, correo o pagos digitales' },
            { id: 'c', text: 'Únicamente las instituciones del gobierno' },
            { id: 'd', text: 'Solo quienes programan aplicaciones' },
          ],
          correctOptionId: 'b',
          explanation: 'Los ataques automatizados buscan cualquier víctima conectada. Cuidar contraseñas, enlaces y datos es un hábito diario para todos.',
        },
        {
          id: 'ic0-l1-q2',
          prompt: 'Si una farmacia o comercio local cobra con tarjeta y guarda recetas o datos de clientes, ¿qué ocurre con esa información?',
          options: [
            { id: 'a', text: 'No tiene valor para nadie' },
            { id: 'b', text: 'Es un blanco atractivo que requiere protección' },
            { id: 'c', text: 'Se protege automáticamente sin hacer nada' },
            { id: 'd', text: 'Solo importa si supera un millón de registros' },
          ],
          correctOptionId: 'b',
          explanation: 'Datos de clientes, pagos, recetas o pasaportes tienen alto valor para los atacantes sin importar el tamaño del negocio.',
        },
        {
          id: 'ic0-l1-q3',
          prompt: '¿Cuál es el costo promedio mundial estimado de una violación de datos según IBM?',
          options: [
            { id: 'a', text: 'Menos de 1,000 dólares' },
            { id: 'b', text: 'Alrededor de 50,000 dólares' },
            { id: 'c', text: 'Más de 4 millones de dólares' },
            { id: 'd', text: 'No genera pérdidas económicas' },
          ],
          correctOptionId: 'c',
          explanation: 'El informe IBM Cost of a Data Breach supera los 4 millones de dólares promedio por incidente, considerando interrupción, multas y reputación.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic2-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Tipos de malware',
      questions: [
        {
          id: 'ic2-l1-q1',
          prompt: '¿Qué tipo de malware cifra los archivos de una empresa y exige un pago para liberarlos?',
          options: [
            { id: 'a', text: 'Adware' },
            { id: 'b', text: 'Ransomware' },
            { id: 'c', text: 'Gusano' },
            { id: 'd', text: 'Cookie' },
          ],
          correctOptionId: 'b',
          explanation: 'El ransomware secuestra los archivos mediante cifrado y pide rescate; la mejor defensa son copias de seguridad aisladas y prevención.',
        },
        {
          id: 'ic2-l1-q2',
          prompt: '¿Cuál es la diferencia clave entre un virus y un gusano (worm)?',
          options: [
            { id: 'a', text: 'El virus necesita que alguien ejecute el archivo; el gusano se propaga solo por la red' },
            { id: 'b', text: 'El gusano solo infecta teléfonos y el virus solo servidores' },
            { id: 'c', text: 'El virus es legal y el gusano es un antivirus' },
            { id: 'd', text: 'No existe ninguna diferencia entre ambos' },
          ],
          correctOptionId: 'a',
          explanation: 'El virus se adhiere a un archivo y requiere ejecución; el gusano explota fallos de red para replicarse automáticamente.',
        },
        {
          id: 'ic2-l1-q3',
          prompt: 'Un programa gratuito promete acelerar tu PC, pero en secreto abre una puerta trasera al atacante. ¿Qué es?',
          options: [
            { id: 'a', text: 'Firewall' },
            { id: 'b', text: 'Troyano' },
            { id: 'c', text: 'Proxy' },
            { id: 'd', text: 'Copia de seguridad' },
          ],
          correctOptionId: 'b',
          explanation: 'El troyano se disfraza de software legítimo o útil para engañar al usuario y abrir acceso oculto al atacante.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic3-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Protección de dispositivos y datos',
      questions: [
        {
          id: 'ic3-l1-q1',
          prompt: '¿Qué tres elementos básicos debes comprobar en cada dispositivo conectado?',
          options: [
            { id: 'a', text: 'Fondo de pantalla, brillo y volumen' },
            { id: 'b', text: 'Contraseña/bloqueo, actualizaciones automáticas y respaldo' },
            { id: 'c', text: 'Bluetooth encendido, Wi-Fi público y ubicación' },
            { id: 'd', text: 'Cantidad de juegos, apps sociales y stickers' },
          ],
          correctOptionId: 'b',
          explanation: 'Bloqueo sólido, actualizaciones automáticas y copias de seguridad periódicas cierran los riesgos más comunes.',
        },
        {
          id: 'ic3-l1-q2',
          prompt: '¿Por qué es tan riesgoso perder un teléfono sin bloqueo ni respaldo?',
          options: [
            { id: 'a', text: 'Solo se pierde la carcasa del equipo' },
            { id: 'b', text: 'Expone cuentas bancarias, correo de recuperación, fotos y contactos' },
            { id: 'c', text: 'Porque el cargador deja de funcionar' },
            { id: 'd', text: 'No hay riesgo si la batería está baja' },
          ],
          correctOptionId: 'b',
          explanation: 'El teléfono concentra banca, correo (llave para restablecer otras cuentas), recuerdos y agenda de contactos.',
        },
        {
          id: 'ic3-l1-q3',
          prompt: '¿Qué medida refuerza inmediatamente tu correo principal aunque alguien adivine tu clave?',
          options: [
            { id: 'a', text: 'Usar la misma clave en todas tus redes' },
            { id: 'b', text: 'Activar la autenticación en dos pasos (2FA/MFA)' },
            { id: 'c', text: 'Compartir la contraseña con un amigo' },
            { id: 'd', text: 'Desactivar las notificaciones' },
          ],
          correctOptionId: 'b',
          explanation: 'La autenticación en dos pasos exige un segundo factor (app autenticadora, llave o código), bloqueando accesos solo con clave robada.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic4-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Defensa de red en la organización',
      questions: [
        {
          id: 'ic4-l1-q1',
          prompt: '¿Qué dispositivo decide qué tráfico entra y sale de la red según reglas de seguridad?',
          options: [
            { id: 'a', text: 'El firewall' },
            { id: 'b', text: 'La impresora de red' },
            { id: 'c', text: 'El cable HDMI' },
            { id: 'd', text: 'El navegador web' },
          ],
          correctOptionId: 'a',
          explanation: 'El firewall actúa como puerta con guardia entre internet y la red interna, filtrando conexiones según políticas.',
        },
        {
          id: 'ic4-l1-q2',
          prompt: '¿Qué diferencia principal existe entre un IDS y un IPS?',
          options: [
            { id: 'a', text: 'El IDS detecta y alerta; el IPS además bloquea activamente el ataque' },
            { id: 'b', text: 'El IDS es hardware y el IPS es un correo' },
            { id: 'c', text: 'El IPS solo guarda fotos' },
            { id: 'd', text: 'Son exactamente lo mismo' },
          ],
          correctOptionId: 'a',
          explanation: 'IDS = Detection (vigila y avisa); IPS = Prevention (detecta y bloquea tráfico malicioso en línea).',
        },
        {
          id: 'ic4-l1-q3',
          prompt: '¿Qué hace un servidor Proxy en la red de una empresa u hotel?',
          options: [
            { id: 'a', text: 'Intermedia la salida a internet, filtra sitios peligrosos y registra visitas' },
            { id: 'b', text: 'Sustituye al aire acondicionado del servidor' },
            { id: 'c', text: 'Formatea los discos cada viernes' },
            { id: 'd', text: 'Elimina la necesidad de contraseñas' },
          ],
          correctOptionId: 'a',
          explanation: 'El proxy actúa como intermediario para inspeccionar, filtrar páginas maliciosas y controlar el acceso web saliente.',
        },
      ],
    },
  },
  {
    courseId: 'introduccion-ciberseguridad-01',
    lessonId: 'ic5-l1',
    placement: 'replace-minievaluacion',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación: Marco legal en República Dominicana',
      questions: [
        {
          id: 'ic5-l1-q1',
          prompt: '¿Qué ley dominicana tipifica los crímenes y delitos de alta tecnología?',
          options: [
            { id: 'a', text: 'Ley 53-07' },
            { id: 'b', text: 'Ley de Tránsito' },
            { id: 'c', text: 'Código de Construcción' },
            { id: 'd', text: 'Ley 100-01' },
          ],
          correctOptionId: 'a',
          explanation: 'La Ley 53-07 sobre Crímenes y Delitos de Alta Tecnología tipifica acceso ilícito, fraude informático, robo de identidad y otros delitos.',
        },
        {
          id: 'ic5-l1-q2',
          prompt: '¿Ante qué organismo especializado de la Policía Nacional se denuncian los delitos informáticos en RD?',
          options: [
            { id: 'a', text: 'DIGESETT' },
            { id: 'b', text: 'DICAT' },
            { id: 'c', text: 'ONAPI' },
            { id: 'd', text: 'INABIE' },
          ],
          correctOptionId: 'b',
          explanation: 'El DICAT (Departamento de Investigación de Crímenes y Delitos de Alta Tecnología) investiga estos delitos junto al Ministerio Público.',
        },
        {
          id: 'ic5-l1-q3',
          prompt: '¿Qué ley protege tus datos personales (cédula, teléfono, salud, finanzas) en República Dominicana?',
          options: [
            { id: 'a', text: 'Ley 172-13' },
            { id: 'b', text: 'Ley 12-90' },
            { id: 'c', text: 'Ley 01-24' },
            { id: 'd', text: 'Ninguna ley los protege' },
          ],
          correctOptionId: 'a',
          explanation: 'La Ley 172-13 regula la protección integral de los datos personales y el consentimiento para su tratamiento.',
        },
      ],
    },
  },
  // Mini-evaluaciones Kahoot! para AppSheet Nivel 1 (crs_mx0l8sm4_81ae)
  {
    courseId: 'crs_mx0l8sm4_81ae',
    lessonId: 'les-app-b1-c3',
    placement: 'after-content',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación Kahoot! · Arquitectura AppSheet',
      questions: [
        {
          id: 'app-b1-m1',
          prompt: '¿Cuál es la ventaja clave de AppSheet frente a compartir directamente un Google Sheets con todo el equipo?',
          options: [
            { id: 'a', text: 'Actúa como capa segura de formularios, reglas e interfaz sin exponer fórmulas' },
            { id: 'b', text: 'Borra la hoja de cálculo original automáticamente' },
            { id: 'c', text: 'Solo funciona cuando todos editan la misma celda a la vez' },
            { id: 'd', text: 'Requiere programar en Java y Swift desde cero' },
          ],
          correctOptionId: 'a',
          explanation: 'AppSheet evita que los usuarios rompan fórmulas o sobrescriban filas ajenas al interactuar mediante vistas y reglas controladas.',
        },
        {
          id: 'app-b1-m2',
          prompt: '¿Cómo funciona la arquitectura Offline-First de AppSheet cuando un operario pierde señal en campo?',
          options: [
            { id: 'a', text: 'Cierra la aplicación y pierde el trabajo' },
            { id: 'b', text: 'Guarda los registros localmente y los sincroniza al recuperar conexión' },
            { id: 'c', text: 'Convierte la app en solo lectura permanente' },
            { id: 'd', text: 'Envía los datos por Bluetooth al servidor' },
          ],
          correctOptionId: 'b',
          explanation: 'El dispositivo mantiene una copia autorizada en caché y encola los cambios hasta que vuelve internet.',
        },
        {
          id: 'app-b1-m3',
          prompt: '¿Qué función debes usar para generar la Key única de cada fila y no depender de _RowNumber?',
          options: [
            { id: 'a', text: 'TODAY()' },
            { id: 'b', text: 'UNIQUEID()' },
            { id: 'c', text: 'NOW()' },
            { id: 'd', text: 'ROW()' },
          ],
          correctOptionId: 'b',
          explanation: 'UNIQUEID() genera un identificador único estable aunque alguien ordene o elimine filas en la hoja.',
        },
      ],
    },
  },
  {
    courseId: 'crs_mx0l8sm4_81ae',
    lessonId: 'les-app-b2-c3',
    placement: 'after-content',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación Kahoot! · Google Sheets como Base Relacional',
      questions: [
        {
          id: 'app-b2-m1',
          prompt: '¿Qué debes hacer en AppSheet inmediatamente después de agregar o renombrar una columna en Google Sheets?',
          options: [
            { id: 'a', text: 'Eliminar la aplicación y crearla de nuevo' },
            { id: 'b', text: 'Pulsar Regenerate Schema en la tabla correspondiente' },
            { id: 'c', text: 'Cambiar el nombre del archivo en Drive' },
            { id: 'd', text: 'No hacer nada, AppSheet borra la columna vieja solo' },
          ],
          correctOptionId: 'b',
          explanation: 'Regenerate Schema vuelve a leer la fila 1 de encabezados para alinear AppSheet con tu hoja de cálculo.',
        },
        {
          id: 'app-b2-m2',
          prompt: '¿Qué elementos rompen la lectura de una tabla en Google Sheets al conectarla con AppSheet?',
          options: [
            { id: 'a', text: 'Encabezados limpios y únicos en la fila 1' },
            { id: 'b', text: 'Celdas combinadas, títulos decorativos arriba y filas de TOTAL GENERAL' },
            { id: 'c', text: 'Separar Clientes y Pedidos en pestañas distintas' },
            { id: 'd', text: 'Usar columnas de fecha con formato estándar' },
          ],
          correctOptionId: 'b',
          explanation: 'Cada pestaña debe ser una tabla pura: encabezados en la fila 1 y registros puros desde la fila 2.',
        },
        {
          id: 'app-b2-m3',
          prompt: 'En la normalización práctica, ¿por qué se separan los catálogos maestros de las transacciones diarias?',
          options: [
            { id: 'a', text: 'Para evitar repetir direcciones, teléfonos o precios en cada movimiento' },
            { id: 'b', text: 'Para que el archivo pese más' },
            { id: 'c', text: 'Porque AppSheet solo permite 10 filas por pestaña' },
            { id: 'd', text: 'Para impedir cualquier relación entre tablas' },
          ],
          correctOptionId: 'a',
          explanation: 'Separar maestros (Clientes, Proveedores, Productos) de transacciones evita duplicidad y errores de actualización.',
        },
      ],
    },
  },
  {
    courseId: 'crs_mx0l8sm4_81ae',
    lessonId: 'les-app-b3-c3',
    placement: 'after-content',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación Kahoot! · Tipos de Columnas y Modelado',
      questions: [
        {
          id: 'app-b3-m1',
          prompt: '¿Cuál es la diferencia entre Key y Label en AppSheet?',
          options: [
            { id: 'a', text: 'Key identifica la fila de forma única; Label es el texto o foto visible para el usuario' },
            { id: 'b', text: 'Label debe ser siempre un número secreto y Key el correo' },
            { id: 'c', text: 'Key y Label siempre deben ser _RowNumber' },
            { id: 'd', text: 'Son exactamente la misma propiedad' },
          ],
          correctOptionId: 'a',
          explanation: 'Key garantiza integridad interna (UNIQUEID()); Label mejora la experiencia visual mostrando el nombre legible.',
        },
        {
          id: 'app-b3-m2',
          prompt: '¿Qué diferencia hay entre Initial Value y App Formula?',
          options: [
            { id: 'a', text: 'Initial Value se calcula solo al crear la fila (editable según config); App Formula recalcula siempre y es solo lectura' },
            { id: 'b', text: 'App Formula solo funciona los domingos' },
            { id: 'c', text: 'Initial Value vuelve la columna invisible siempre' },
            { id: 'd', text: 'No tienen ninguna diferencia' },
          ],
          correctOptionId: 'a',
          explanation: 'Initial Value es ideal para valores iniciales como TODAY() o UNIQUEID(); App Formula sirve para cálculos dinámicos.',
        },
        {
          id: 'app-b3-m3',
          prompt: '¿Qué tipo de columna captura automáticamente fecha y hora cuando un campo específico cambia de valor?',
          options: [
            { id: 'a', text: 'LatLong' },
            { id: 'b', text: 'ChangeTimestamp' },
            { id: 'c', text: 'EnumList' },
            { id: 'd', text: 'Price' },
          ],
          correctOptionId: 'b',
          explanation: 'ChangeTimestamp registra la marca de tiempo exacta en el instante en que se cumple el cambio configurado.',
        },
      ],
    },
  },
  {
    courseId: 'crs_mx0l8sm4_81ae',
    lessonId: 'les-app-b4-c3',
    placement: 'after-content',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación Kahoot! · Relaciones Ref, Virtual Columns y Slices',
      questions: [
        {
          id: 'app-b4-m1',
          prompt: 'Cuando creas una columna tipo Ref hacia la tabla Clientes, ¿qué valor guarda AppSheet realmente en Google Sheets?',
          options: [
            { id: 'a', text: 'El Label completo del cliente' },
            { id: 'b', text: 'La Key (ID) del registro padre' },
            { id: 'c', text: 'Una captura de pantalla de la fila' },
            { id: 'd', text: 'El número de fila en texto' },
          ],
          correctOptionId: 'b',
          explanation: 'AppSheet guarda la Key internamente para mantener integridad referencial, mientras muestra el Label en pantalla.',
        },
        {
          id: 'app-b4-m2',
          prompt: '¿Qué sintaxis de desreferenciación lee el campo Tarifa desde una columna Ref llamada [Proyecto]?',
          options: [
            { id: 'a', text: 'VLOOKUP(Proyecto, Tarifa)' },
            { id: 'b', text: '[Proyecto].[Tarifa]' },
            { id: 'c', text: 'Proyecto->Tarifa()' },
            { id: 'd', text: '=SUM(Proyecto.Tarifa)' },
          ],
          correctOptionId: 'b',
          explanation: 'La notación [Columna_Ref].[Campo_Padre] obtiene valores relacionados al instante sin duplicarlos.',
        },
        {
          id: 'app-b4-m3',
          prompt: '¿Para qué sirve principalmente un Slice en AppSheet?',
          options: [
            { id: 'a', text: 'Para filtrar filas, columnas y permisos de una tabla según un criterio o rol' },
            { id: 'b', text: 'Para borrar permanentemente datos de Google Sheets' },
            { id: 'c', text: 'Para cambiar el color de fondo del navegador' },
            { id: 'd', text: 'Para exportar la app a código C++' },
          ],
          correctOptionId: 'a',
          explanation: 'Un Slice crea una vista filtrada y segura de una tabla existente (por ejemplo, "Proyectos_Activos").',
        },
      ],
    },
  },
  {
    courseId: 'crs_mx0l8sm4_81ae',
    lessonId: 'les-app-b5-c3',
    placement: 'after-content',
    interaction: {
      type: 'inline-quiz',
      title: 'Mini-evaluación Kahoot! · Interfaz UX, Vistas y Acciones',
      questions: [
        {
          id: 'app-b5-m1',
          prompt: '¿Qué vista es más recomendable en móvil para listas operativas rápidas con 2–3 datos y botones de acción?',
          options: [
            { id: 'a', text: 'Vista Deck' },
            { id: 'b', text: 'Hoja de cálculo sin formato' },
            { id: 'c', text: 'Vista de código JSON' },
            { id: 'd', text: 'Solo menú lateral oculto' },
          ],
          correctOptionId: 'a',
          explanation: 'La vista Deck muestra tarjetas limpias en móvil con título, subtítulo, imagen opcional y botones de acción directa.',
        },
        {
          id: 'app-b5-m2',
          prompt: '¿Qué logran las Actions de un toque en comparación con abrir el formulario completo de edición?',
          options: [
            { id: 'a', text: 'Reducen clics y errores al ejecutar cambios de estado controlados al instante' },
            { id: 'b', text: 'Obligan al usuario a escribir todo el registro desde cero' },
            { id: 'c', text: 'Desactivan la sincronización con Google Sheets' },
            { id: 'd', text: 'Solo funcionan para administradores de Google Cloud' },
          ],
          correctOptionId: 'a',
          explanation: 'Una Action como "Aprobar Solicitud" cambia columnas específicas con validación y sin pasos innecesarios.',
        },
        {
          id: 'app-b5-m3',
          prompt: '¿Qué buena práctica evita saturar la app con Format Rules?',
          options: [
            { id: 'a', text: 'Pintar todas las filas de 8 colores diferentes' },
            { id: 'b', text: 'Reservar iconos y colores solo para estados críticos o alertas reales' },
            { id: 'c', text: 'Poner texto parpadeante en cada campo' },
            { id: 'd', text: 'Eliminar todas las etiquetas de columna' },
          ],
          correctOptionId: 'b',
          explanation: 'La jerarquía visual funciona cuando el color destaca excepciones o estados importantes sin ruido visual.',
        },
      ],
    },
  },
];

export function getLessonInteractions(courseId: string, lessonId: string): LessonInteractionConfig[] {
  return LESSON_INTERACTIONS.filter(
    (x) =>
      (x.courseId === courseId || (x.courseId === 'crs_mx0l8sm4_81ae' && lessonId.startsWith('les-app-'))) &&
      x.lessonId === lessonId
  );
}
