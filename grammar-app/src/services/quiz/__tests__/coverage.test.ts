import { expect, it } from 'vitest';
import n3 from '../../../data/n3/grammar.json';
import type { GrammarItem } from '../../../types/japanese';
import { grammarQuestions } from '../grammarQuestions';
import { seeded } from './seeded';

it('every N3 grammar point can come up in a quiz', () => {
  const level = Object.values(n3).flat() as GrammarItem[];
  const asked = new Set(Array.from({ length: 5 }, (_, i) => grammarQuestions(level, level, seeded(i + 1), level.length)).flat().map((q) => q.uid));
  expect(level.filter((item) => !asked.has(item.uid)).map((item) => item.uid)).toEqual([]);
});
