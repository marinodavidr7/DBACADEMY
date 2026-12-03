import { describe, it, expect } from 'vitest';
import { isQuizQuestionCorrect, type UnifiedQuizQuestion } from './KahootQuizEngine';
import { getLessonInteractions } from '../data/lessonInteractions';
import { normalizeValidQuizQuestions } from '../utils/quizNormalizer';
import { getAppSheetFallbackQuiz } from '../data/appsheetModuleQuizzes';
import type { CourseQuizQuestion } from '../types';

describe('KahootQuizEngine & lessonInteractions', () => {
  it('evaluates single-choice and multi-choice questions accurately', () => {
    const single: UnifiedQuizQuestion = {
      id: 'q1',
      prompt: 'Key recomendada',
      options: [
        { id: 'a', text: '_RowNumber' },
        { id: 'b', text: 'UNIQUEID()' },
      ],
      correctIndexes: [1],
      multiple: false,
    };
    expect(isQuizQuestionCorrect(single, [1])).toBe(true);
    expect(isQuizQuestionCorrect(single, [0])).toBe(false);
    expect(isQuizQuestionCorrect(single, [])).toBe(false);

    const multi: UnifiedQuizQuestion = {
      id: 'q2',
      prompt: 'Selecciona dos',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
      correctIndexes: [0, 2],
      multiple: true,
    };
    expect(isQuizQuestionCorrect(multi, [2, 0])).toBe(true);
    expect(isQuizQuestionCorrect(multi, [0])).toBe(false);
    expect(isQuizQuestionCorrect(multi, [0, 1, 2])).toBe(false);
  });

  it('filters out broken questions with empty option text or missing answers', () => {
    const broken: CourseQuizQuestion[] = [
      {
        id: 'q-broken',
        prompt: '¿Qué significa que AppSheet sea Offline-First?',
        options: [
          { id: 'o1', text: '' },
          { id: 'o2', text: '   ' },
        ],
        multiple: false,
        explanation: '',
        correctIndexes: [0],
      },
      {
        id: 'q-no-correct',
        prompt: 'Sin respuesta correcta',
        options: [
          { id: 'o3', text: 'Opción A' },
          { id: 'o4', text: 'Opción B' },
        ],
        multiple: false,
        explanation: '',
        correctIndexes: [],
      },
      {
        id: 'q-valid',
        prompt: 'Pregunta válida',
        options: [
          { id: 'o5', text: '' },
          { id: 'o6', text: 'Correcta' },
          { id: 'o7', text: 'Incorrecta' },
        ],
        multiple: false,
        explanation: 'Explicación',
        correctIndexes: [1],
      },
    ];

    const cleaned = normalizeValidQuizQuestions(broken);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].id).toBe('q-valid');
    expect(cleaned[0].options.map((o) => o.text)).toEqual(['Correcta', 'Incorrecta']);
    // Index 1 shifted to 0 after removing empty option 0
    expect(cleaned[0].correctIndexes).toEqual([0]);
  });

  it('provides 5 valid fallback questions for every AppSheet Nivel 1 module', () => {
    for (const modId of ['mod-app-b1', 'mod-app-b2', 'mod-app-b3', 'mod-app-b4', 'mod-app-b5']) {
      const normalized = normalizeValidQuizQuestions(getAppSheetFallbackQuiz(modId));
      expect(normalized).toHaveLength(5);
    }
  });

  it('resolves mini-evaluaciones for both Ciberseguridad and AppSheet', () => {
    const cyber = getLessonInteractions('introduccion-ciberseguridad-01', 'ic4-l1');
    expect(cyber.some((x) => x.interaction.type === 'inline-quiz')).toBe(true);

    const appsheet = getLessonInteractions('crs_mx0l8sm4_81ae', 'les-app-b1-c3');
    expect(appsheet.some((x) => x.interaction.type === 'inline-quiz')).toBe(true);
  });
});
