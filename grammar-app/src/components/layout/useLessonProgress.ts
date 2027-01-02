import { useCallback } from 'react';
import type { LessonProgress } from '../../services/progress/lessonProgress';
import type { LevelType } from '../../types/japanese';
import { useProgress, type ProgressCode } from '../common/useProgress';
import type { StudySection } from './sectionTheme';

const NONE: Record<number, LessonProgress> = {};

/** Flashcard progress per lesson of one section. Empty for grammar, which has no cards. */
export function useLessonProgress(level: LevelType, section: StudySection): Record<number, LessonProgress> {
  const read = useCallback(
    async ({ progressRepository, countByLesson, dayNumber }: ProgressCode) =>
      section === 'grammar'
        ? NONE
        : countByLesson(await progressRepository.getLevel(level), section, dayNumber(new Date())),
    [level, section]
  );
  return useProgress(read) ?? NONE;
}
