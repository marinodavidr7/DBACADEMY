import React, { useMemo } from 'react';
import type { LessonInlineQuizConfig } from '../data/lessonInteractions';
import { KahootQuizEngine, type UnifiedQuizQuestion } from './KahootQuizEngine';

interface Props {
  config: LessonInlineQuizConfig;
  storageKey: string;
  onAllCorrect?: () => void;
}

export const InlineLessonQuiz: React.FC<Props> = ({ config, storageKey, onAllCorrect }) => {
  const questions: UnifiedQuizQuestion[] = useMemo(
    () =>
      config.questions.map((q) => {
        const correctIdx = q.options.findIndex((o) => o.id === q.correctOptionId);
        return {
          id: q.id,
          prompt: q.prompt,
          options: q.options.map((o) => ({ id: o.id, text: o.text })),
          correctIndexes: correctIdx >= 0 ? [correctIdx] : [],
          multiple: false,
          explanation: q.explanation,
        };
      }),
    [config.questions]
  );

  if (questions.length === 0) return null;

  return (
    <KahootQuizEngine
      title={config.title || 'Mini-evaluación'}
      badgeLabel="Mini-evaluación Kahoot!"
      questions={questions}
      passThreshold={0.7}
      storageKey={`dba_inline_quiz_v2_${storageKey}`}
      defaultMode="kahoot"
      defaultTimerSeconds={config.timerSeconds ?? 25}
      startInLobby={false}
      isMiniQuiz
      onComplete={(res) => {
        if (res.correctCount === res.totalCount && res.totalCount > 0) {
          onAllCorrect?.();
        }
      }}
    />
  );
};
