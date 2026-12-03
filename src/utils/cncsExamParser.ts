export interface CncsExamOption {
  letter: string;
  text: string;
}

export interface CncsExamQuestion {
  number: number;
  prompt: string;
  options: CncsExamOption[];
  correctLetter: string;
  explanation?: string;
}

export interface CncsExam {
  title: string;
  objective: string;
  passScore: number;
  totalQuestions: number;
  timeMinutes: number;
  questions: CncsExamQuestion[];
  source: string;
}

const ANSWER_KEY_RE = /(\d+)\s*[-–]\s*([A-D])/gi;

export function parseCncsExam(content: string, title = ''): CncsExam | null {
  if (!content) return null;
  const hasQuestions = /###\s*Las 25 preguntas/i.test(content) || /###\s*Las \d+ preguntas/i.test(content);
  const hasKey = /###\s*Clave de respuestas/i.test(content);
  if (!hasQuestions || !hasKey) return null;

  const timeMatch = content.match(/(\d+)\s*minutos?/i);
  const passMatch = content.match(/(\d+)\s*(?:respuestas correctas\s*de|\/)\s*(\d+)/i);
  const sourceMatch = content.match(/###\s*Fuente\s*\n([\s\S]*?)(?=\n###|\n$)/i);

  // Extract questions section
  const qSectionMatch = content.match(/###\s*Las \d+ preguntas\s*\n([\s\S]*?)(?=\n###\s*Clave de respuestas)/i);
  if (!qSectionMatch) return null;
  const qSection = qSectionMatch[1];

  // Parse answer key
  const keySectionMatch = content.match(/###\s*Clave de respuestas\s*\n([\s\S]*?)(?=\n###|\n$)/i);
  const keySection = keySectionMatch ? keySectionMatch[1] : '';
  const keyMap = new Map<number, string>();
  let km: RegExpExecArray | null;
  const keyRe = /(\d+)\s*[-–]\s*([A-D])/gi;
  while ((km = keyRe.exec(keySection)) !== null) {
    keyMap.set(Number(km[1]), km[2].toUpperCase());
  }
  if (keyMap.size < 5) return null;

  // Parse questions: split by lines starting with number.
  const lines = qSection.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const questions: CncsExamQuestion[] = [];
  let current: { num: number; text: string } | null = null;
  const flush = () => {
    if (!current) return;
    const parsed = parseQuestionLine(current.num, current.text, keyMap.get(current.num) || '');
    if (parsed) questions.push(parsed);
  };
  for (const line of lines) {
    const m = line.match(/^(\d+)\.\s+(.*)$/);
    if (m) {
      flush();
      current = { num: Number(m[1]), text: m[2].trim() };
    } else if (current) {
      // continuation line
      current.text += ' ' + line;
    }
  }
  flush();

  if (questions.length < 5) return null;

  return {
    title,
    objective: '',
    passScore: passMatch ? Number(passMatch[1]) : 20,
    totalQuestions: questions.length,
    timeMinutes: timeMatch ? Number(timeMatch[1]) : 30,
    questions,
    source: sourceMatch ? sourceMatch[1].trim() : '',
  };
}

function parseQuestionLine(num: number, raw: string, correctLetter: string): CncsExamQuestion | null {
  // Extract options A) ... B) ... C) ... D) or A) Verdadero B) Falso
  const optRe = /\b([A-D])\)\s*/g;
  const matches: { letter: string; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = optRe.exec(raw)) !== null) {
    matches.push({ letter: m[1].toUpperCase(), index: m.index });
  }
  if (matches.length < 2) return null;

  const prompt = raw.slice(0, matches[0].index).trim().replace(/\s+/g, ' ');
  const options: CncsExamOption[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i].letter.length + 2; // "A) "
    const end = i + 1 < matches.length ? matches[i + 1].index : raw.length;
    const text = raw.slice(start, end).trim().replace(/\s+/g, ' ');
    options.push({ letter: matches[i].letter, text });
  }

  return {
    number: num,
    prompt,
    options,
    correctLetter: correctLetter || '',
  };
}

export function isCncsExamLesson(content: string): boolean {
  return /###\s*Las \d+ preguntas/i.test(content) && /###\s*Clave de respuestas/i.test(content);
}

/** Detecta formato DB Academy R.D: "Cuestionario..." con preguntas numeradas, opciones a)/b)/c)/d) y "Respuesta: x. ..." */
export function isDbAcademyQuizLesson(content: string): boolean {
  const hasNumbered = /^\d+\.\s+/m.test(content);
  const hasRespuesta = /Respuesta:\s*[a-dA-D]/i.test(content);
  const hasOptions = /\ba\)\s+/i.test(content) && /\bb\)\s+/i.test(content);
  return hasNumbered && hasRespuesta && hasOptions && !isCncsExamLesson(content);
}

export function parseDbAcademyQuiz(content: string, title = ''): CncsExam | null {
  if (!content) return null;
  if (!isDbAcademyQuizLesson(content)) return null;

  const timeMatch = content.match(/(\d+)\s*minutos?/i);
  const passMatch = content.match(/(?:aprueba con|Se aprueba con)\s*(\d+)\s*(?:de|\/)\s*(\d+)/i);
  const totalMatch = content.match(/(\d+)\s*preguntas/i);

  const lines = content.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const questions: CncsExamQuestion[] = [];
  let current: { num: number; text: string } | null = null;
  const flush = () => {
    if (!current) return;
    const q = parseDbQuestion(current.num, current.text);
    if (q) questions.push(q);
  };
  for (const line of lines) {
    const m = line.match(/^(\d+)\.\s+(.*)$/);
    if (m) { flush(); current = { num: Number(m[1]), text: m[2].trim() }; }
    else if (current) { current.text += ' ' + line; }
  }
  flush();

  if (questions.length < 3) return null;
  const total = questions.length;
  const passScore = passMatch ? Number(passMatch[1]) : Math.ceil(total * 0.7);
  return {
    title,
    objective: '',
    passScore,
    totalQuestions: total,
    timeMinutes: timeMatch ? Number(timeMatch[1]) : 20,
    questions,
    source: 'DB Academy R.D',
  };
}

function parseDbQuestion(num: number, raw: string): CncsExamQuestion | null {
  // Format: ... a) ... b) ... c) ... d) ... Respuesta: b. Explicación
  const ansMatch = raw.match(/Respuesta:\s*([a-dA-D])\.\s*([\s\S]*)$/i);
  const correctLetter = ansMatch ? ansMatch[1].toUpperCase() : '';
  const explanation = ansMatch ? ansMatch[2].trim() : '';
  const body = ansMatch ? raw.slice(0, ansMatch.index).trim() : raw;

  const optRe = /\b([a-dA-D])\)\s*/g;
  const matches: { letter: string; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = optRe.exec(body)) !== null) {
    matches.push({ letter: m[1].toUpperCase(), index: m.index });
  }
  if (matches.length < 2) return null;

  const prompt = body.slice(0, matches[0].index).trim().replace(/\s+/g, ' ');
  const options: CncsExamOption[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + 3; // "a) "
    const end = i + 1 < matches.length ? matches[i + 1].index : body.length;
    const text = body.slice(start, end).trim().replace(/\s+/g, ' ').replace(/[.]\s*$/, '');
    options.push({ letter: matches[i].letter, text });
  }

  if (!correctLetter) return null;
  // attach explanation to prompt? CncsExamQuestion has no explanation field; put in source or extend. 
  // We'll store explanation in text by extending - but interface is fixed. Keep simple: include explanation in review via a side channel.
  (options as any).__explanation = explanation;
  const q: any = { number: num, prompt, options, correctLetter, explanation };
  return q as CncsExamQuestion;
}

export function isAnyExamLesson(content: string): boolean {
  return isCncsExamLesson(content) || isDbAcademyQuizLesson(content);
}

export function parseAnyExam(content: string, title = ''): CncsExam | null {
  return parseCncsExam(content, title) || parseDbAcademyQuiz(content, title);
}
