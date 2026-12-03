import type { CourseQuizQuestion } from '../types';
import type { UnifiedQuizQuestion } from '../components/KahootQuizEngine';

function extractOptionText(opt: unknown): string {
  if (typeof opt === 'string') return opt.trim();
  if (opt && typeof opt === 'object') {
    const rec = opt as Record<string, unknown>;
    const candidate = rec.text ?? rec.label ?? rec.title ?? rec.value;
    if (typeof candidate === 'string') return candidate.trim();
  }
  return '';
}

function extractOptionId(opt: unknown, fallback: string): string {
  if (opt && typeof opt === 'object') {
    const id = (opt as Record<string, unknown>).id;
    if (typeof id === 'string' && id.trim()) return id;
  }
  return fallback;
}

export function normalizeValidQuizQuestions(rawQuestions: CourseQuizQuestion[]): UnifiedQuizQuestion[] {
  const out: UnifiedQuizQuestion[] = [];
  for (const q of rawQuestions) {
    const prompt = typeof q.prompt === 'string' ? q.prompt.trim() : '';
    if (!prompt) continue;

    const rawOpts = Array.isArray(q.options) ? q.options : [];
    const indexMap = new Map<number, number>();
    const validOptions: { id: string; text: string }[] = [];

    rawOpts.forEach((opt, origIdx) => {
      const text = extractOptionText(opt);
      if (text.length > 0) {
        indexMap.set(origIdx, validOptions.length);
        validOptions.push({
          id: extractOptionId(opt, `${q.id}-opt-${origIdx}`),
          text,
        });
      }
    });

    if (validOptions.length < 2) continue;

    const rawCorrect = Array.isArray(q.correctIndexes) ? q.correctIndexes : [];
    const validCorrectIndexes = rawCorrect
      .map((origIdx) => indexMap.get(origIdx))
      .filter((idx): idx is number => typeof idx === 'number' && idx >= 0 && idx < validOptions.length);

    if (validCorrectIndexes.length === 0) continue;

    out.push({
      id: q.id,
      prompt,
      options: validOptions,
      correctIndexes: [...new Set(validCorrectIndexes)],
      multiple: Boolean(q.multiple),
      explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
    });
  }
  return out;
}
