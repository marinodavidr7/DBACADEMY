import React from 'react';
import type { LessonActivity } from '../../types';
import { QuizActivity } from './QuizActivity';
import { TrueFalseActivity } from './TrueFalseActivity';
import { ClozeActivity } from './ClozeActivity';
import { CodeFillActivity } from './CodeFillActivity';
import { DragDropActivity } from './DragDropActivity';
import { FlashcardsActivity } from './FlashcardsActivity';
import { WordGameActivity } from './WordGameActivity';
import { MemoryMatchActivity } from './MemoryMatchActivity';
import { GamificationPanel } from './GamificationPanel';

interface Props {
  activity: LessonActivity;
  userId: string;
  courseId: string;
  lessonId: string;
}

export const ActivityRenderer: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const common = { userId, courseId, lessonId };
  switch (activity.type) {
    case 'quiz': return <QuizActivity activity={activity} {...common} />;
    case 'true-false': return <TrueFalseActivity activity={activity} {...common} />;
    case 'cloze': return <ClozeActivity activity={activity} {...common} />;
    case 'code-fill': return <CodeFillActivity activity={activity} {...common} />;
    case 'drag-drop': return <DragDropActivity activity={activity} {...common} />;
    case 'flashcards': return <FlashcardsActivity activity={activity} {...common} />;
    case 'word-game': return <WordGameActivity activity={activity} {...common} />;
    case 'memory-match': return <MemoryMatchActivity activity={activity} {...common} />;
    case 'gamification': return <GamificationPanel activity={activity} {...common} />;
    default: return null;
  }
};
