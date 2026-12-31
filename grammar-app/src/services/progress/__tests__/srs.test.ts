import { describe, expect, it } from 'vitest';
import { CardProgress, dayNumber, Grade, review } from '../srs';

const DAY = 20_000;

/** Reviews on the given days (counted from DAY); returns the record after each. */
function run(steps: Array<[number, Grade]>): CardProgress[] {
  let card: CardProgress | null = null;
  return steps.map(([day, grade]) => (card = review(card, grade, DAY + day)));
}

describe('review', () => {
  // Expected values come from ts-fsrs 6.0.1 with its default weights and short-term steps off.
  it.each<[string, Array<[number, Grade]>, Array<[number, number]>]>([
    ['reviews on time', [[0, 'good'], [2, 'good'], [13, 'good'], [60, 'good']],
      [[2.3065, 2.11810397], [10.96433194, 2.11121424], [46.28021494, 2.1043314], [164.66603334, 2.09745544]]],
    ['a late review', [[0, 'good'], [40, 'good']], [[2.3065, 2.11810397], [40.72042271, 2.11121424]]],
    ['a known word', [[0, 'easy'], [8, 'good']], [[8.2956, 1], [38.90515015, 1]]],
    ['a hard start', [[0, 'again'], [1, 'good'], [3, 'good']],
      [[0.212, 6.4133], [1.88678762, 6.40211507], [6.26916146, 6.39094132]]],
    ['forgetting', [[0, 'good'], [2, 'good'], [13, 'again'], [14, 'good']],
      [[2.3065, 2.11810397], [10.96433194, 2.11121424], [1.5383372, 7.39223814], [3.5539099, 7.38007427]]],
  ])('matches the reference implementation: %s', (_name, steps, expected) => {
    run(steps).forEach((card, i) => {
      expect(card.stability).toBeCloseTo(expected[i][0], 4);
      expect(card.difficulty).toBeCloseTo(expected[i][1], 4);
    });
  });

  it('brings a new word back in 2 days, a known one in 8, and keeps "Again" due today', () => {
    expect(review(null, 'good', DAY).due).toBe(DAY + 2);
    expect(review(null, 'easy', DAY).due).toBe(DAY + 8);
    expect(review(null, 'again', DAY).due).toBe(DAY);
  });

  it('treats repeats on the same day as practice: only the due day moves', () => {
    const first = review(null, 'again', DAY);
    expect(review(first, 'good', DAY)).toEqual({ ...first, due: DAY + 1 });
    expect(review(first, 'again', DAY)).toEqual(first);
  });

  it('counts review days and lapses', () => {
    const card = run([[0, 'good'], [2, 'again'], [2, 'again'], [2, 'good'], [3, 'good']]).at(-1)!;
    expect(card.reps).toBe(3);
    expect(card.lapses).toBe(1);
  });

  it('never plans further than a year ahead', () => {
    const card = run([[0, 'easy'], [8, 'good'], [100, 'good'], [400, 'good']]).at(-1)!;
    expect(card.stability).toBeGreaterThan(365);
    expect(card.due).toBe(DAY + 400 + 365);
  });

  it('survives a clock that was moved back', () => {
    const card = review(null, 'good', DAY);
    expect(review(card, 'good', DAY - 5)).toEqual({ ...card, due: DAY - 5 + 2 });
  });
});

describe('dayNumber', () => {
  it('starts the day at 04:00 local time', () => {
    const evening = dayNumber(new Date(2026, 0, 31, 23, 0));
    expect(dayNumber(new Date(2026, 1, 1, 3, 59))).toBe(evening);
    expect(dayNumber(new Date(2026, 1, 1, 4, 0))).toBe(evening + 1);
  });

  it('gives whole, consecutive days all year, DST included', () => {
    for (let d = 1; d < 366; d++) {
      expect(dayNumber(new Date(2026, 0, d + 1, 12)) - dayNumber(new Date(2026, 0, d, 12))).toBe(1);
    }
  });
});
