import React, { useMemo } from 'react';
import type { LessonActivity } from '../../types';
import { KahootQuizEngine, type UnifiedQuizQuestion } from '../KahootQuizEngine';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props {
  activity: Extract<LessonActivity, { type: 'quiz' }>;
  userId: string;
  courseId: string;
  lessonId: string;
}

export const QuizActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  const questions: UnifiedQuizQuestion[] = useMemo(() => {
    const qs = (cfg.questions || []).map((q) => {
      const correctIdx = q.options.findIndex((o) => o.id === q.correctOptionId);
      return {
        id: q.id,
        prompt: q.prompt,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
        correctIndexes: correctIdx >= 0 ? [correctIdx] : [],
        multiple: false,
        explanation: q.explanation,
      };
    });
    return qs;
  }, [cfg.questions]);

  const passThreshold = (cfg.passingScore ?? activity.passingScore ?? 70) / 100;
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  return (
    <div className="my-4">
      <KahootQuizEngine
        title={activity.title || 'Quiz a tu ritmo'}
        subtitle={activity.instructions}
        badgeLabel="Quiz a tu ritmo"
        questions={questions}
        passThreshold={passThreshold}
        storageKey={`dba_act_quiz_${userId}_${courseId}_${lessonId}_${activity.id}`}
        defaultMode="kahoot"
        defaultTimerSeconds={cfg.timePerQuestionSec ?? 25}
        startInLobby={false}
        onComplete={(res) => {
          const baseXp = res.correctCount * (cfg.pointsPerCorrect ?? 10);
          const bonus = res.percentage >= 80 ? 20 : 0;
          const xpEarned = baseXp + bonus;
          const bestScore = Math.max(prev?.bestScore ?? 0, res.percentage);
          const prevXp = prev?.xpEarned ?? 0;
          if (xpEarned > prevXp) addXp(userId, courseId, xpEarned - prevXp);
          saveActivityResult(userId, courseId, lessonId, {
            activityId: activity.id,
            status: res.passed ? 'completed' : 'failed',
            bestScore,
            attempts: (prev?.attempts ?? 0) + 1,
            xpEarned: Math.max(prevXp, xpEarned),
            completedAt: res.passed ? new Date().toISOString() : prev?.completedAt,
            updatedAt: new Date().toISOString(),
          });
        }}
      />
    </div>
  );
};
