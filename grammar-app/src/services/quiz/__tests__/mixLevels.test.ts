import { describe, expect, it } from 'vitest';
import { mixLevels } from '../mixLevels';
import type { Question } from '../question';
import { seeded } from './seeded';

const quiz = (level: 'n5' | 'n4' | 'n1', size: number, word = (i: number) => `${level} word ${i}`): Question[] =>
  Array.from({ length: size }, (_, i) => ({
    uid: `${level}-vocab-1-${i + 1}`, kind: 'word-to-meaning', prompt: word(i), options: ['a', 'b', 'c', 'd'], correct: 0,
    about: { word: word(i), reading: '', meaning: '' },
  }));
const perLevel = (questions: Question[]) =>
  ['n5', 'n4', 'n1'].map((l) => questions.filter((q) => q.uid.startsWith(l)).length);

describe('mixLevels', () => {
  it('asks ten, shared out evenly, with the extra one going to any level', () => {
    const runs = Array.from({ length: 30 }, (_, i) => perLevel(mixLevels([quiz('n5', 10), quiz('n4', 10), quiz('n1', 10)], seeded(i + 1))));
    for (const run of runs) expect([...run].sort()).toEqual([3, 3, 4]);
    for (const level of [0, 1, 2]) expect(runs.some((run) => run[level] === 4)).toBe(true);
  });

  it('fills up from the other levels when one has too few', () => {
    expect(perLevel(mixLevels([quiz('n5', 2), quiz('n4', 10)], seeded()))).toEqual([2, 8, 0]);
    expect(mixLevels([quiz('n5', 2), quiz('n4', 3)], seeded())).toHaveLength(5);
  });

  it('asks a word that two levels list once', () => {
    const same = (i: number) => `word ${i}`;
    const words = mixLevels([quiz('n5', 6, same), quiz('n4', 6, same)], seeded()).map((q) => q.prompt);
    expect(words).toHaveLength(6);
    expect(new Set(words).size).toBe(6);
  });
});
