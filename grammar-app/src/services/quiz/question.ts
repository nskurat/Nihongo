import type { Uid } from '../../types/content';

export const QUESTIONS_PER_QUIZ = 10;
export const OPTIONS = 4;

/** Which side of the word is asked; more kinds join as question types are added. */
export type QuestionKind = 'word-to-meaning' | 'meaning-to-word';

/** One multiple-choice question about one item. */
export interface Question {
  /** The item asked about. */
  uid: Uid;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  /** Index of the right option. */
  correct: number;
}

/** Same contract as `Math.random`; passed in so tests are repeatable. */
export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
