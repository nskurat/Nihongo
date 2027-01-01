import type { QuizSection } from '../../utils/decks';

/** What a section is called in a quiz's title, and what it asks about. */
export const NAMES: Record<QuizSection, { title: string; items: string }> = {
  vocab: { title: 'vocabulary', items: 'words' },
  kanji: { title: 'kanji', items: 'kanji' },
  grammar: { title: 'grammar', items: 'patterns' },
};
