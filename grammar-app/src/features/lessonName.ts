import type { LastLesson } from '../store/useAppStore';
import { SECTIONS } from '../utils/sections';

export const lessonPath = ({ level, section, lesson }: LastLesson): string => `/${level.toLowerCase()}/${section}/${lesson}`;

/** "N3 Vocabulary, Lesson 5". A reading page belongs to a level, not to a lesson. */
export function lessonName({ level, section, lesson }: LastLesson): string {
  const label = SECTIONS.find((s) => s.id === section)?.label ?? '';
  return section === 'reading' ? `${level} ${label}` : `${level} ${label}, Lesson ${lesson}`;
}
