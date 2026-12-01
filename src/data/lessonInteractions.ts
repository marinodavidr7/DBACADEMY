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
        { id: 'sd', title: 'Santo Domingo', text: 'La farmacia de barrio cobra con tarjeta y guarda recetas en un sistema. Cada dato guardado es un blanco.', x: 52, y: 48 },
        { id: 'sti', title: 'Santiago', text: 'Negocios locales venden por WhatsApp e Instagram, manejando datos de clientes, pagos y entregas.', x: 35, y: 30 },
        { id: 'pc', title: 'Punta Cana', text: 'El hotel reserva habitaciones en línea y guarda pasaportes de sus huéspedes. Proteger esos datos es crítico.', x: 78, y: 52 },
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
        { id: 'virus', title: 'Virus', text: 'Se adhiere a un archivo legítimo y necesita que alguien lo ejecute para propagarse.', x: 20, y: 30 },
        { id: 'gusano', title: 'Gusano', text: 'Se copia solo por la red, sin ayuda de nadie, como Stuxnet.', x: 50, y: 30 },
        { id: 'ransom', title: 'Ransomware', text: 'Cifra los archivos y pide rescate. Hoy es el malware que más dinero mueve.', x: 80, y: 30 },
        { id: 'troyano', title: 'Troyano', text: 'Se disfraza de programa útil y abre una puerta trasera.', x: 35, y: 70 },
        { id: 'spy', title: 'Spyware', text: 'Espía en silencio: registra teclas, roba contraseñas y vigila la actividad.', x: 65, y: 70 },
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
        { id: 'banco', title: 'Banco', text: 'Tu teléfono puede ser tu banca. Sin bloqueo y respaldo, un robo puede exponer tus cuentas.', x: 20, y: 45 },
        { id: 'fotos', title: 'Fotos', text: 'Tus fotos y recuerdos personales pueden perderse o filtrarse si no hay respaldo ni protección.', x: 40, y: 45 },
        { id: 'correo', title: 'Correo', text: 'El correo da acceso a restablecer otras cuentas. Protegerlo es proteger tu identidad digital.', x: 60, y: 45 },
        { id: 'contactos', title: 'Contactos', text: 'Tus contactos y agenda contienen información tuya y de otras personas que también debes cuidar.', x: 80, y: 45 },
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
        { id: 'fw', title: 'Firewall', text: 'Es la puerta con guardia: decide qué tráfico entra y sale según reglas.', x: 25, y: 50 },
        { id: 'ids', title: 'IDS/IPS', text: 'El IDS detecta y avisa; el IPS además bloquea el ataque en el acto.', x: 45, y: 50 },
        { id: 'proxy', title: 'Proxy', text: 'Intermediario: filtra páginas peligrosas y registra lo que visitan los usuarios.', x: 65, y: 50 },
        { id: 'av', title: 'Antivirus corporativo', text: 'Protege cada equipo desde adentro y centraliza alertas para el administrador.', x: 82, y: 50 },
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
        { id: 'ley5307', title: 'Ley 53-07', text: 'Ley sobre Crímenes y Delitos de Alta Tecnología (2007). Tipifica delitos informáticos y sus penas.', x: 20, y: 50 },
        { id: 'ley17213', title: 'Ley 172-13', text: 'Protege datos personales: nombre, cédula, teléfono, salud y datos financieros.', x: 50, y: 50 },
        { id: 'dicat', title: 'DICAT', text: 'Departamento de Investigación de Crímenes y Delitos de Alta Tecnología de la Policía Nacional.', x: 80, y: 50 },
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
];

export function getLessonInteractions(courseId: string, lessonId: string): LessonInteractionConfig[] {
  return LESSON_INTERACTIONS.filter((x) => x.courseId === courseId && x.lessonId === lessonId);
}
