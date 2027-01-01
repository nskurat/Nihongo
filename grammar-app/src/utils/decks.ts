import type { LevelType } from '../types/japanese';
import { LESSON_RANGES } from './levels';

export type DeckSection = 'vocab' | 'kanji';
/** Grammar has quizzes but no flashcards. */
export type QuizSection = DeckSection | 'grammar';

/** The `:deck` part of `/:level/flashcards/:deck` and `/:level/quiz/:deck`: one lesson of one section, `vocab-3` or `kanji-3`. */
export interface Deck<S extends QuizSection = DeckSection> {
  section: S;
  lesson: number;
}

export type QuizDeck = Deck<QuizSection>;

export const FLASHCARDS = 'flashcards';
export const QUIZ = 'quiz';
export const REVIEW_PATH = '/review';

/** N5 and N4 titles rarely appear word for word in their examples, so those levels have no grammar quiz yet. */
export const hasGrammarQuiz = (level: LevelType): boolean => level !== 'N5' && level !== 'N4';

/** null for anything that is not a quiz this level has. */
export function parseQuizDeck(level: LevelType, raw: string | undefined): QuizDeck | null {
  const match = /^(vocab|kanji|grammar)-([1-9]\d*)$/.exec(raw ?? '');
  if (!match) return null;
  const section = match[1] as QuizSection;
  const lesson = Number(match[2]);
  const { min, max } = LESSON_RANGES[level];
  if (lesson < min || lesson > max || (section === 'grammar' && !hasGrammarQuiz(level))) return null;
  return { section, lesson };
}

/** null for anything that is not a flashcard deck this level has. */
export function parseDeck(level: LevelType, raw: string | undefined): Deck | null {
  const deck = parseQuizDeck(level, raw);
  return deck && deck.section !== 'grammar' ? { section: deck.section, lesson: deck.lesson } : null;
}

export const deckPath = (level: LevelType, { section, lesson }: Deck): string =>
  `/${level.toLowerCase()}/${FLASHCARDS}/${section}-${lesson}`;

/** Which lessons a quiz opened from a lesson asks about: that one, everything up to it, or the whole level. */
export type QuizScope = 'lesson' | 'to-here' | 'level';

/** The query parameter that holds the scope, so the path still says which lesson to go back to. */
export const SCOPE_PARAM = 'lessons';

/** The scopes that differ from each other: on the first lesson "up to here" is the lesson, on the last it is the level. */
export function quizScopes(level: LevelType, lesson: number): QuizScope[] {
  const { min, max } = LESSON_RANGES[level];
  return lesson === min || lesson === max ? ['lesson', 'level'] : ['lesson', 'to-here', 'level'];
}

/** Anything this lesson doesn't offer is read as the lesson alone. */
export const parseQuizScope = (level: LevelType, lesson: number, raw: string | null): QuizScope =>
  quizScopes(level, lesson).find((s) => s === raw) ?? 'lesson';

/** First and last lesson of a quiz. */
export interface LessonSpan {
  from: number;
  to: number;
}

export function quizSpan(level: LevelType, lesson: number, scope: QuizScope): LessonSpan {
  const { min, max } = LESSON_RANGES[level];
  return { from: scope === 'lesson' ? lesson : min, to: scope === 'level' ? max : lesson };
}

export const quizPath = (level: LevelType, { section, lesson }: QuizDeck, scope: QuizScope = 'lesson'): string =>
  `/${level.toLowerCase()}/${QUIZ}/${section}-${lesson}${scope === 'lesson' ? '' : `?${SCOPE_PARAM}=${scope}`}`;
