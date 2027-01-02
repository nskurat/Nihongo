import { describe, expect, it } from 'vitest';
import type { GrammarItem } from '../../../types/japanese';
import type { LessonSpan } from '../../../utils/decks';
import { GAP, grammarQuestions, grammarQuiz, patternForms } from '../grammarQuestions';
import { seeded } from './seeded';

let n = 0;
const point = (title: string, meaning: string, tags: string[], jp: string, extra: Partial<GrammarItem> = {}): GrammarItem => ({
  uid: `n3-grammar-1-${++n}`, level: 'N3', section: 'grammar', lesson: 1, title, meaning, tags,
  structure: 'N + x', explanation: '', examples: [{ jp, en: `English of ${title}` }], ...extra,
});
const offered = (item: GrammarItem, level: GrammarItem[]) =>
  new Set(Array.from({ length: 40 }, (_, i) => grammarQuestions([item], level, seeded(i + 1))).flat().flatMap((q) => q.options));

const COMPARE = point('〜に比べて', 'compared with', ['comparison'], '兄に比べて、背が低い。');
const FAIR = [
  point('〜にとって', 'for someone', ['viewpoint-standpoint'], '私にとって、大切だ。'),
  point('〜によると', 'according to', ['hearsay'], '新聞によると、雨だ。'),
  point('〜を込めて', 'filled with', ['emotion-expression'], '心を込めて、作った。'),
];

describe('patternForms', () => {
  it.each([
    ['〜に比べて', ['に比べて']],
    ['〜際（に）', ['際に']], // 際 alone could match inside another word
    ['〜向け／〜向き', ['向け', '向き']],
    ['むしろ', ['むしろ']],
    ['〜ば〜ほど', []],
    ['Quantity + は（at least）', []],
    ['〜は', []],
  ])('%s', (title, forms) => {
    expect(patternForms(title)).toEqual(forms);
  });
});

describe('grammarQuiz', () => {
  it("asks the lesson's own points first, then earlier lessons', never later ones", () => {
    const level = [COMPARE, ...FAIR].map((p, i) => ({ ...p, lesson: i + 1 }));
    const ask = (span: LessonSpan) => grammarQuiz(level, span, seeded()).map((q) => level.find((p) => p.uid === q.uid)!.lesson);
    const lessons = (lesson: number) =>
      ask({ from: lesson, to: lesson });
    expect(lessons(1)).toEqual([1]);
    expect(lessons(3)[0]).toBe(3);
    expect([...lessons(3)].sort()).toEqual([1, 2, 3]);
    expect(ask({ from: 1, to: 3 }).sort()).toEqual([1, 2, 3]);
  });

  it('stops at ten', () => {
    const level = [...Array(4)].flatMap((_, i) => [COMPARE, ...FAIR].map((p) => ({ ...p, uid: `n3-grammar-${i + 1}-${p.uid}` as const, lesson: i + 1 })));
    expect(grammarQuiz(level as GrammarItem[], { from: 4, to: 4 }, seeded())).toHaveLength(10);
  });
});

describe('grammarQuestions', () => {
  it('takes the pattern out of its example and shows the translation', () => {
    const [q] = grammarQuestions([COMPARE], [COMPARE, ...FAIR], seeded());
    expect(q).toMatchObject({ uid: COMPARE.uid, kind: 'grammar-gap', prompt: `兄${GAP}、背が低い。`, hint: 'English of 〜に比べて' });
    expect(q.options[q.correct]).toBe('に比べて');
    expect([...q.options].sort()).toEqual(['に比べて', 'にとって', 'によると', 'を込めて'].sort());
  });

  it('asks a hand-written question as it is, whatever else the level has', () => {
    const item = point('Nも', 'also', [], 'わたしは学生です。エマさんも学生です。', {
      quiz: [{ sentence: 'わたしは学生です。エマさん【も】学生です。', wrong: ['を', 'に', 'と'] }],
    });
    const [q] = grammarQuestions([item], [item], seeded());
    expect(q).toMatchObject({ prompt: `わたしは学生です。エマさん${GAP}学生です。`, hint: 'English of Nも' });
    expect(q.options[q.correct]).toBe('も');
    expect([...q.options].sort()).toEqual(['も', 'を', 'に', 'と'].sort());
  });

  it('never offers a pattern of the same or a close function, or with a shared meaning', () => {
    const unfair = [
      point('〜よりも', 'more than', ['comparison'], '兄よりも、高い。'),
      point('〜にひきかえ', 'unlike', ['concession-contrast'], '兄にひきかえ、弟は遊ぶ。'),
      point('〜に対して', 'compared to', ['viewpoint-standpoint'], '兄に対して、弟は静かだ。'),
    ];
    const options = offered(COMPARE, [COMPARE, ...unfair, ...FAIR]);
    for (const text of ['よりも', 'にひきかえ', 'に対して']) expect(options).not.toContain(text);
  });

  it('does not count a shared register as a shared function', () => {
    const formal = { tags: ['comparison', 'formal-written'] };
    const item = { ...COMPARE, ...formal };
    const level = FAIR.map((p) => ({ ...p, tags: [...p.tags!, 'formal-written'] }));
    expect(grammarQuestions([item], [item, ...level], seeded())).toHaveLength(1);
  });

  it('offers only patterns that sit in the same place in a sentence', () => {
    const final = point('〜に違いない', 'must be', ['certainty-expectation'], '彼は学生に違いない。');
    expect(offered(COMPARE, [COMPARE, final, ...FAIR])).not.toContain('に違いない');
    expect(grammarQuestions([final], [final, ...FAIR], seeded())).toEqual([]);
  });

  it('leaves out points without a usable example', () => {
    const level = [COMPARE, ...FAIR];
    for (const item of [
      point('〜ば〜ほど', 'the more', ['degree-extent'], '見れば見るほどいい。'),
      point('〜において', 'in', ['existence-location'], '日本における問題。'),
      point('〜なんて', 'such as', ['quotation'], 'うそなんて、なんてひどい。'),
      point('〜だらけ', 'full of', [], '泥だらけだ。'),
    ]) {
      expect(grammarQuestions([item], [...level, item], seeded())).toEqual([]);
    }
  });
});
