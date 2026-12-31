/**
 * Spaced repetition: when a card should come back. Pure, no clock and no storage.
 *
 * The memory model is FSRS-6 with its published default weights (py-fsrs / ts-fsrs, MIT,
 * © Open Spaced Repetition), reduced to three grades and whole days. Stability is the number
 * of days until recall falls to 90%, which is also the target, so the interval is the
 * stability rounded to a whole day.
 */

/** `easy` is offered only on a card's first review ("I know this"). */
export type Grade = 'again' | 'good' | 'easy';

export interface CardProgress {
  /** Day number (see `dayNumber`) the card is due. */
  due: number;
  /** Day of the last review. */
  last: number;
  /** Days until recall falls to 90%. */
  stability: number;
  /** 1 (easy) to 10. */
  difficulty: number;
  /** Days on which the card was reviewed. */
  reps: number;
  /** Times it was forgotten after having been learned. */
  lapses: number;
}

const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614,
  0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
] as const;

/** FSRS's own numbering; its "hard" (2) is not offered. */
const RATING: Record<Grade, 1 | 3 | 4> = { again: 1, good: 3, easy: 4 };

const DECAY = -W[20];
const FACTOR = 0.9 ** (1 / DECAY) - 1;
const MIN_STABILITY = 0.001;
const MAX_INTERVAL = 365;
/** A study day starts at 04:00, so a late-night session belongs to the day before. */
const DAY_START_HOUR = 4;

/** Local calendar day as a whole number; consecutive days differ by 1, also across DST. */
export function dayNumber(now: Date): number {
  const day = now.getDate() - (now.getHours() < DAY_START_HOUR ? 1 : 0);
  return Date.UTC(now.getFullYear(), now.getMonth(), day) / 86_400_000;
}

const clampDifficulty = (d: number) => Math.min(Math.max(d, 1), 10);
const rawInitialDifficulty = (rating: number) => W[4] - Math.exp(W[5] * (rating - 1)) + 1;
const interval = (stability: number) => Math.min(Math.max(Math.round(stability), 1), MAX_INTERVAL);

function nextDifficulty(difficulty: number, rating: number): number {
  const change = (-W[6] * (rating - 3) * (10 - difficulty)) / 9;
  return clampDifficulty(W[7] * rawInitialDifficulty(4) + (1 - W[7]) * (difficulty + change));
}

function nextStability({ stability: s, difficulty: d }: CardProgress, elapsed: number, grade: Grade): number {
  const recall = (1 + (FACTOR * elapsed) / s) ** DECAY;
  if (grade === 'again') {
    const forgotten = W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp((1 - recall) * W[14]);
    return Math.min(forgotten, s / Math.exp(W[17] * W[18]));
  }
  const bonus = grade === 'easy' ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * s ** -W[9] * (Math.exp((1 - recall) * W[10]) - 1) * bonus);
}

/**
 * The card's record after a review on day `today`. "Again" leaves it due today. Only the first
 * grade of a day changes the memory estimate; repeats in the same session are practice.
 */
export function review(card: CardProgress | null, grade: Grade, today: number): CardProgress {
  const dueAfter = (stability: number) => (grade === 'again' ? today : today + interval(stability));
  const rating = RATING[grade];

  if (!card) {
    const stability = W[rating - 1];
    const difficulty = clampDifficulty(rawInitialDifficulty(rating));
    return { due: dueAfter(stability), last: today, stability, difficulty, reps: 1, lapses: 0 };
  }

  // `>=` also covers a device clock that was moved back.
  if (card.last >= today) return { ...card, due: dueAfter(card.stability) };

  const stability = Math.max(nextStability(card, today - card.last, grade), MIN_STABILITY);
  return {
    due: dueAfter(stability),
    last: today,
    stability,
    difficulty: nextDifficulty(card.difficulty, rating),
    reps: card.reps + 1,
    lapses: card.lapses + (grade === 'again' ? 1 : 0),
  };
}

export const isDue = (card: CardProgress, today: number): boolean => card.due <= today;
