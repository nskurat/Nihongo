import type { LevelType } from '../types/japanese';
import { LESSON_RANGES } from './levels';

export type DeckSection = 'vocab' | 'kanji';

/** The `:deck` part of `/:level/flashcards/:deck` and `/:level/quiz/:deck`: one lesson of one section, `vocab-3` or `kanji-3`. */
export interface Deck {
  section: DeckSection;
  lesson: number;
}

export const FLASHCARDS = 'flashcards';
export const QUIZ = 'quiz';
export const REVIEW_PATH = '/review';

/** null for anything that is not a deck this level has. */
export function parseDeck(level: LevelType, raw: string | undefined): Deck | null {
  const match = /^(vocab|kanji)-([1-9]\d*)$/.exec(raw ?? '');
  if (!match) return null;
  const lesson = Number(match[2]);
  const { min, max } = LESSON_RANGES[level];
  return lesson >= min && lesson <= max ? { section: match[1] as DeckSection, lesson } : null;
}

export const deckPath = (level: LevelType, { section, lesson }: Deck): string =>
  `/${level.toLowerCase()}/${FLASHCARDS}/${section}-${lesson}`;

export const quizPath = (level: LevelType, { section, lesson }: Deck): string =>
  `/${level.toLowerCase()}/${QUIZ}/${section}-${lesson}`;
