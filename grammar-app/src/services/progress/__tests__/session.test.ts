import { describe, expect, it } from 'vitest';
import type { LevelProgress } from '../ProgressStore';
import { answer, countNew, nextDue, startSession } from '../session';
import { review } from '../srs';

const DAY = 20_000;
const deck = Array.from({ length: 25 }, (_, i) => `n5-vocab-1-${i + 1}`);

describe('startSession', () => {
  it('introduces ten new cards in deck order', () => {
    expect(startSession(deck, {}, DAY).queue).toEqual(deck.slice(0, 10));
  });

  it('puts due cards first, longest overdue first, and leaves out cards due later', () => {
    const progress: LevelProgress = {
      [deck[0]]: review(null, 'good', DAY - 2),
      [deck[1]]: review(null, 'good', DAY - 9),
      [deck[2]]: review(null, 'good', DAY - 1),
    };
    expect(startSession(deck, progress, DAY).queue).toEqual([deck[1], deck[0], ...deck.slice(3, 13)]);
  });

  it('continues a half-finished batch: 4 graded, one of them "Again"', () => {
    const progress: LevelProgress = { [deck[0]]: review(null, 'again', DAY) };
    for (const uid of deck.slice(1, 4)) progress[uid] = review(null, 'good', DAY);
    expect(startSession(deck, progress, DAY).queue).toEqual([deck[0], ...deck.slice(4, 10)]);
  });

  it('starts the next ten after a finished batch', () => {
    const progress = Object.fromEntries(deck.slice(0, 10).map((uid) => [uid, review(null, 'good', DAY)]));
    expect(startSession(deck, progress, DAY).queue).toEqual(deck.slice(10, 20));
    expect(countNew(deck, progress)).toBe(15);
    expect(nextDue(deck, progress)).toBe(DAY + 2);
  });
});

describe('answer', () => {
  it('finishes a card, or brings it back five cards later', () => {
    const start = { queue: deck.slice(0, 8), done: [] };
    expect(answer(start, 'good')).toEqual({ queue: deck.slice(1, 8), done: [deck[0]] });
    expect(answer(start, 'again').queue).toEqual([...deck.slice(1, 6), deck[0], ...deck.slice(6, 8)]);
  });

  it('repeats the last card until it is known', () => {
    const last = { queue: [deck[0]], done: [] };
    expect(answer(last, 'again')).toEqual(last);
  });
});
