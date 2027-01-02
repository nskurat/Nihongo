import { describe, expect, it } from 'vitest';
import { gapProblem } from '../../../../scripts/lib/grammarQuiz';

const ROW = { examples: [{ jp: '駅で新聞を買います。' }] };
const check = (sentence: string, wrong = ['に', 'を', 'へ'], examples: string[] = []) => gapProblem({ sentence, wrong }, ROW, new Set(examples));

describe('gapProblem', () => {
  it('accepts an example with its answer marked', () => {
    expect(check('駅【で】新聞を買います。')).toBeNull();
  });

  it.each([
    ['駅で新聞を買います。', undefined, 'exactly one'],
    ['駅【で】新聞【を】買います。', undefined, 'exactly one'],
    ['駅【で】本を買います。', undefined, 'not one of the examples'],
    ['駅【で】新聞を買います。', ['に', 'を'], 'three wrong options'],
    ['駅【で】新聞を買います。', ['に', 'を', 'を'], 'three wrong options'],
    ['駅【で】新聞を買います。', ['に', 'を', 'で'], 'three wrong options'],
  ])('rejects %s %s', (sentence, wrong, reason) => {
    expect(check(sentence, wrong)).toContain(reason);
  });

  it('rejects an option that makes another example', () => {
    expect(check('駅【で】新聞を買います。', ['に', 'の', 'へ'], ['駅の新聞を買います。'])).toContain('"の" also');
  });
});
