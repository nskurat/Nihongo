import type { LevelProgress } from './ProgressStore';
import { isDue } from './srs';

/** What was done in one lesson's flashcards. */
export interface LessonProgress {
  /** Cards answered at least once. */
  studied: number;
  /** Of those, cards due today or earlier. */
  due: number;
}

/** Studied and due cards per lesson number, for one section of the level `progress` belongs to. */
export function countByLesson(
  progress: LevelProgress,
  section: 'vocab' | 'kanji',
  today: number
): Record<number, LessonProgress> {
  const lessons: Record<number, LessonProgress> = {};
  for (const [uid, record] of Object.entries(progress)) {
    // `{level}-{section}-{lesson}-{n}`
    const [, uidSection, lesson] = uid.split('-');
    if (uidSection !== section) continue;
    const entry = (lessons[Number(lesson)] ??= { studied: 0, due: 0 });
    entry.studied++;
    if (isDue(record, today)) entry.due++;
  }
  return lessons;
}
