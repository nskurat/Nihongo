import type { LevelType } from '../types/japanese';
import { isSectionAvailable, LESSON_RANGES } from './levels';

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
/** Setting up a quiz; `/run` below it is the quiz (utils/customQuiz.ts). */
export const CUSTOM_QUIZ_PATH = '/quiz';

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

/** What a quiz opened from a lesson asks about: that lesson, everything up to it, the whole level, or several whole levels. */
export type QuizScope = 'lesson' | 'to-here' | 'level' | 'mix';

export interface QuizChoice {
  scope: QuizScope;
  /** Easiest first. The lesson's own level, and for a mix the others too. */
  levels: LevelType[];
}

/** Query parameters that hold the choice, so the path still says which lesson to go back to. */
export const SCOPE_PARAM = 'lessons';
export const LEVELS_PARAM = 'levels';

/** The levels with a quiz on this section, easiest first. */
export const quizLevels = (section: QuizSection): LevelType[] =>
  (Object.keys(LESSON_RANGES) as LevelType[]).filter(
    (level) => isSectionAvailable(level, section) && (section !== 'grammar' || hasGrammarQuiz(level))
  );

/** The scopes that differ from each other: on the first lesson "up to here" is the lesson, on the last it is the level. */
export function quizScopes(level: LevelType, lesson: number): QuizScope[] {
  const { min, max } = LESSON_RANGES[level];
  return lesson === min || lesson === max ? ['lesson', 'level', 'mix'] : ['lesson', 'to-here', 'level', 'mix'];
}

/** What "Mix levels" starts with: this level and the one before it, or after it when this is the easiest. */
export function defaultMix(level: LevelType, section: QuizSection): LevelType[] {
  const all = quizLevels(section);
  const first = Math.max(0, all.indexOf(level) - 1);
  return all.slice(first, first + 2);
}

/** Anything this lesson doesn't offer is read as the lesson alone; a mix always includes the lesson's level. */
export function parseQuizChoice(level: LevelType, { section, lesson }: QuizDeck, query: URLSearchParams): QuizChoice {
  const asked = query.get(LEVELS_PARAM)?.toUpperCase().split('-') ?? [];
  const levels = quizLevels(section).filter((l) => l === level || asked.includes(l));
  if (levels.length > 1) return { scope: 'mix', levels };
  const scope = quizScopes(level, lesson).find((s) => s !== 'mix' && s === query.get(SCOPE_PARAM));
  return { scope: scope ?? 'lesson', levels: [level] };
}

/** First and last lesson a quiz asks about at one level. */
export interface LessonSpan {
  from: number;
  to: number;
}

export interface LevelSpan extends LessonSpan {
  level: LevelType;
}

export function quizSpans(lesson: number, { scope, levels }: QuizChoice): LevelSpan[] {
  const whole = scope === 'level' || scope === 'mix';
  return levels.map((level) => {
    const { min, max } = LESSON_RANGES[level];
    return { level, from: scope === 'lesson' ? lesson : min, to: whole ? max : lesson };
  });
}

export function quizPath(level: LevelType, { section, lesson }: QuizDeck, choice?: QuizChoice): string {
  const path = `/${level.toLowerCase()}/${QUIZ}/${section}-${lesson}`;
  if (!choice || choice.scope === 'lesson') return path;
  if (choice.scope === 'mix') return `${path}?${LEVELS_PARAM}=${choice.levels.join('-').toLowerCase()}`;
  return `${path}?${SCOPE_PARAM}=${choice.scope}`;
}
