import { describe, expect, it } from 'vitest';
import { parseCustomQuiz, quizParts, runPath, setupPath, spansTitle, suggestQuiz } from '../customQuiz';

const parse = (query: string) => parseCustomQuiz(new URLSearchParams(query));

describe('custom quiz address', () => {
  it('round-trips', () => {
    const quiz = { sections: ['vocab' as const, 'grammar' as const], spans: [{ level: 'N5' as const, from: 2, to: 9 }, { level: 'N1' as const, from: 32, to: 32 }], count: 10 };
    expect(setupPath(quiz)).toBe('/quiz?ask=vocab-grammar&n5=2-9&n1=32');
    expect(parse(runPath(quiz).split('?')[1])).toEqual(quiz);
    expect(setupPath({ ...quiz, count: 30 })).toBe('/quiz?ask=vocab-grammar&n5=2-9&n1=32&count=30');
    expect(spansTitle(quiz.spans)).toBe('N5 Lessons 2 to 9, N1 Lesson 32');
  });

  it.each([
    ['ask=VOCAB-junk-vocab&n5=9-2', { sections: ['vocab'], spans: [{ level: 'N5', from: 2, to: 9 }] }],
    ['ask=kanji&n3=1-99&n9=1', { sections: ['kanji'], spans: [{ level: 'N3', from: 1, to: 24 }] }],
    ['ask=kanji&n3=all', { sections: ['kanji'], spans: [{ level: 'N3', from: 1, to: 24 }] }],
    ['n4=0', { sections: [], spans: [{ level: 'N4', from: 1, to: 25 }] }],
    ['ask=kanji&n3=1&count=20', { sections: ['kanji'], spans: [{ level: 'N3', from: 1, to: 1 }], count: 20 }],
    ['ask=kanji&n3=1&count=5000', { sections: ['kanji'], spans: [{ level: 'N3', from: 1, to: 1 }] }],
    ['ask=', null],
    ['', null],
  ])('reads %s', (query, expected) => {
    expect(parse(query)).toEqual(expected && { count: 10, ...expected });
  });

  it('asks every section at every chosen level', () => {
    expect(quizParts(parse('ask=vocab-grammar&n5=1&n3=2')!)).toEqual([
      { section: 'vocab', spans: [{ level: 'N5', from: 1, to: 1 }, { level: 'N3', from: 2, to: 2 }] },
      { section: 'grammar', spans: [{ level: 'N5', from: 1, to: 1 }, { level: 'N3', from: 2, to: 2 }] },
    ]);
    expect(quizParts(parse('ask=grammar')!)).toEqual([]);
  });

  it('suggests what was studied so far', () => {
    expect(suggestQuiz(null)).toEqual({ sections: ['vocab'], spans: [{ level: 'N5', from: 1, to: 25 }], count: 10 });
    expect(suggestQuiz({ level: 'N2', section: 'grammar', lesson: 7 })).toEqual({ sections: ['grammar'], spans: [{ level: 'N2', from: 1, to: 7 }], count: 10 });
    expect(suggestQuiz({ level: 'N5', section: 'grammar', lesson: 7 }).sections).toEqual(['grammar']);
    expect(suggestQuiz({ level: 'N5', section: 'reading', lesson: 7 }).sections).toEqual(['vocab']);
  });
});
