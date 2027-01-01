import { describe, expect, it } from 'vitest';
import type { Uid } from '../../../types/content';
import type { VocabItem } from '../../../types/japanese';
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
    const runs = Array.from({ length: 30 }, (_, i) => perLevel(mixLevels([quiz('n5', 10), quiz('n4', 10), quiz('n1', 10)], [], seeded(i + 1))));
    for (const run of runs) expect([...run].sort()).toEqual([3, 3, 4]);
    for (const level of [0, 1, 2]) expect(runs.some((run) => run[level] === 4)).toBe(true);
  });

  it('fills up from the other levels when one has too few', () => {
    expect(perLevel(mixLevels([quiz('n5', 2), quiz('n4', 10)], [], seeded()))).toEqual([2, 8, 0]);
    expect(mixLevels([quiz('n5', 2), quiz('n4', 3)], [], seeded())).toHaveLength(5);
  });

  it('asks a word that two levels list once', () => {
    const same = (i: number) => `word ${i}`;
    const words = mixLevels([quiz('n5', 6, same), quiz('n4', 6, same)], [], seeded()).map((q) => q.prompt);
    expect(words).toHaveLength(6);
    expect(new Set(words).size).toBe(6);
  });

  it('knows a word in another spelling or form, whatever was asked about it', () => {
    const row = (uid: Uid, word: string, reading: string, meaning: string, pos = 'verb-ichidan'): VocabItem => ({
      uid, level: 'N5', section: 'vocab', lesson: 1, word, reading, meaning, pos,
    });
    const words = [
      row('n5-vocab-1-1', '晴れる', 'はれる', 'to clear up'), row('n5-vocab-1-2', 'いす', 'いす', 'chair', 'noun'),
      row('n4-vocab-1-1', '晴れます', 'はれます', 'clear up'), row('n4-vocab-1-2', '椅子', 'いす', 'chair, seat', 'noun'),
    ];
    words.push(row('n5-vocab-1-3', '研究します', 'けんきゅうします', 'to research', 'verb-irregular'));
    words.push(row('n4-vocab-1-3', '研究', 'けんきゅう', 'research, study', 'noun'));
    // Same sound, another word.
    words.push(row('n1-vocab-1-1', '腫れる', 'はれる', 'to swell'));
    const mixed = mixLevels([quiz('n5', 3), quiz('n4', 3), quiz('n1', 1)], words, seeded());
    expect(mixed).toHaveLength(4);
    expect(mixed.some((q) => q.uid === 'n1-vocab-1-1')).toBe(true);
  });
});
