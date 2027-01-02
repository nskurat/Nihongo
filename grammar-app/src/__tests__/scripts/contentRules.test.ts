import { describe, expect, it } from 'vitest';
import { bracketsBalance, lessonProblems, readingFits, rowProblems, type ContentRow } from '../../../../scripts/lib/contentRules';

const vocab = (over: Record<string, unknown>): ContentRow => ({
  uid: 'n5-vocab-1-1', section: 'vocab', word: '学校', reading: 'がっこう', meaning: 'school', ...over,
});
const kanji = (over: Record<string, unknown>): ContentRow => ({
  uid: 'n5-kanji-1-1', section: 'kanji', kanji: '学', meaning: 'study', onyomi: ['ガク'], kunyomi: ['まな・ぶ'],
  compounds: [{ word: '学校', reading: 'がっこう', meaning: 'school' }], ...over,
});
const grammar = (over: Record<string, unknown>): ContentRow => ({
  uid: 'n5-grammar-1-1', section: 'grammar', title: 'Aは Bです', meaning: 'A is B', structure: 'Aは Bです', tags: [], ...over,
});

describe('readingFits', () => {
  it.each([
    ['学校', 'がっこう'], ['食べます', 'たべます'], ['〜ヶ月', 'かげつ'], ['％', 'パーセント'], ['コンピューター室', 'コンピューターしつ'], ['お土産', 'おみやげ'],
  ])('%s / %s', (word, reading) => expect(readingFits(word, reading)).toBe(true));

  it.each([
    ['この辺', 'へん'], ['高みの見物', 'たかみけんぶつ'], ['ずっと', 'ずうっと'], ['大人しい', 'おとな'],
  ])('not %s / %s', (word, reading) => expect(readingFits(word, reading)).toBe(false));
});

describe('bracketsBalance', () => {
  it('needs each bracket closed by its own kind', () => {
    expect(bracketsBalance('film (e.g., war)［する］')).toBe(true);
    expect(bracketsBalance('dramatization (e.g., film')).toBe(false);
    expect(bracketsBalance('reason (in 理由）')).toBe(false);
  });
});

describe('rowProblems', () => {
  it('accepts good rows', () => {
    for (const row of [vocab({}), kanji({}), grammar({})]) expect(rowProblems(row)).toEqual([]);
  });

  it.each<[string, ContentRow]>([
    ['is blank', vocab({ meaning: ' ' })],
    ['spaces around', vocab({ meaning: ' sale' })],
    ['has kanji', vocab({ reading: '学こう' })],
    ['half of its example', vocab({ exampleJp: '学校です。' })],
    ['does not exist', vocab({ meaning: 'see N5 Lesson 99' })],
    ['onyomi in hiragana', kanji({ onyomi: ['がく'] })],
    ['does not contain the kanji', kanji({ compounds: [{ word: '先生', reading: 'せんせい', meaning: 'teacher' }] })],
    ['JLPT level', grammar({ structure: 'N1は N2です' })],
    ['unknown tag', grammar({ tags: ['no-such-tag'] })],
  ])('reports: %s', (message, row) => {
    expect(rowProblems(row).join()).toContain(message);
  });
});

describe('lessonProblems', () => {
  it('reports empty lessons and repeats', () => {
    const data = { 1: [vocab({}), vocab({ uid: 'n5-vocab-1-2' })], 2: [] };
    const found = lessonProblems(data, { min: 1, max: 3 });
    expect(found).toHaveLength(3);
    expect(lessonProblems({ 1: [kanji({})], 2: [kanji({ uid: 'n5-kanji-2-1' })] }, { min: 1, max: 2 })).toHaveLength(1);
  });
});
