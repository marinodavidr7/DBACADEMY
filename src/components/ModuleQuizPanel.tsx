import React, { useMemo } from 'react';
import type { CourseModule } from '../types';
import { migrateModuleQuiz } from '../utils/courseEditor';
import { normalizeValidQuizQuestions } from '../utils/quizNormalizer';
import { getAppSheetFallbackQuiz } from '../data/appsheetModuleQuizzes';
import { KahootQuizEngine, type UnifiedQuizQuestion } from './KahootQuizEngine';

interface ModuleQuizPanelProps {
  module: CourseModule;
  courseId: string;
  userId?: string;
  sectionTitle: string;
  onPassed: () => void;
}

const QUIZ_STORAGE_PREFIX = 'dbacademy_mod_quiz_v4_';

export const ModuleQuizPanel: React.FC<ModuleQuizPanelProps> = ({
  module,
  courseId,
  userId,
  sectionTitle,
  onPassed,
}) => {
  const normalizedModule = useMemo(() => migrateModuleQuiz(module), [module]);

  const questions: UnifiedQuizQuestion[] = useMemo(() => {
    const validFromModule = normalizeValidQuizQuestions(normalizedModule.questions ?? []);
    const fallbackAppSheet = normalizeValidQuizQuestions(getAppSheetFallbackQuiz(module.id));

    if (fallbackAppSheet.length === 0) {
      return validFromModule;
    }

    // Si en BD hay preguntas incompletas/en blanco o menos de 3 válidas, completar con el banco curado
    if (validFromModule.length === 0) {
      return fallbackAppSheet;
    }
    if (validFromModule.length < 3) {
      const seenPrompts = new Set(validFromModule.map((q) => q.prompt.toLowerCase()));
      const extra = fallbackAppSheet.filter((q) => !seenPrompts.has(q.prompt.toLowerCase()));
      return [...validFromModule, ...extra];
    }
    return validFromModule;
  }, [normalizedModule, module.id]);

  if (normalizedModule.quizEnabled === false || questions.length === 0) {
    return null;
  }

  return (
    <KahootQuizEngine
      title={`${sectionTitle} · ${module.title}`}
      badgeLabel="Evaluación Interactiva · Estilo Kahoot!"
      questions={questions}
      passThreshold={0.7}
      storageKey={`${QUIZ_STORAGE_PREFIX}${userId || 'anon'}_${courseId}_${module.id}`}
      defaultMode="kahoot"
      defaultTimerSeconds={30}
      startInLobby
      onComplete={(res) => {
        if (res.passed) {
          onPassed();
        }
      }}
    />
  );
};
