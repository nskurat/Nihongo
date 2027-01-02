import type { Uid } from '../../types/content';

export const QUESTIONS_PER_QUIZ = 10;
export const OPTIONS = 4;

/** Choose the form of a verb or an い-adjective. */
export type FormKind =
  | 'te-form'
  | 'ta-form'
  | 'nai-form'
  | 'dictionary-form'
  | 'adjective-negative'
  | 'adjective-past';

export type QuestionKind = 'word-to-meaning' | 'meaning-to-word' | 'kanji-to-meaning' | 'reading' | 'grammar-gap' | FormKind;

/** One multiple-choice question about one item. */
export interface Question {
  /** The item asked about. */
  uid: Uid;
  kind: QuestionKind;
  prompt: string;
  /** How the prompt is read, when the question isn't about that. */
  promptReading?: string;
  /** Shown under the prompt: what it means, when the question isn't about that. */
  hint?: string;
  options: string[];
  /** Index of the right option. */
  correct: number;
  /** The word asked about, shown with the answer. */
  about: { word: string; reading: string; meaning: string };
}

/** Same contract as `Math.random`; passed in so tests are repeatable. */
export type Random = () => number;

export const pickOne = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)];

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The same question for another try, with its options in a new order. */
export function askAgain(question: Question, random: Random): Question {
  const options = shuffle(question.options, random);
  return { ...question, options, correct: options.indexOf(question.options[question.correct]) };
}
