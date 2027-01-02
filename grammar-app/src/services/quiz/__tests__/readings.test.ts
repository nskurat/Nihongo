import { describe, expect, it } from 'vitest';
import type { KanjiItem, VocabItem } from '../../../types/japanese';
import { kanjiQuestions } from '../kanjiQuestions';
import { kanjiReadings, takeApart, wrongReadings } from '../readings';
import { wordQuestions } from '../wordQuestions';
import { seeded } from './seeded';

const kanji = (character: string, onyomi: string[], kunyomi: string[], extra: Partial<KanjiItem> = {}): KanjiItem => ({
  uid: `n5-kanji-1-${character}`, level: 'N5', section: 'kanji', lesson: 1, kanji: character, meaning: character, onyomi, kunyomi, strokes: 1, ...extra,
});
const read = (word: string, reading: string) => takeApart(word, reading)!;
/** Every wrong reading offered over many tries. */
const offered = (word: ReturnType<typeof read>, level: Array<ReturnType<typeof read>>, known: KanjiItem[]) =>
  new Set(Array.from({ length: 40 }, (_, i) => wrongReadings(word, level, kanjiReadings(known), seeded(i + 1)) ?? []).flat());

describe('takeApart', () => {
  it('separates the part of the reading that belongs to the kanji', () => {
    expect(takeApart('食べます', 'たべます')).toMatchObject({ kanji: ['食'], core: 'た', before: '', after: 'べます' });
    expect(takeApart('お茶', 'おちゃ')).toMatchObject({ core: 'ちゃ', before: 'お' });
    expect(takeApart('親切[な]', 'しんせつ[な]')).toMatchObject({ core: 'しんせつ', after: '[な]' });
  });
  it.each([
    ['ねこ', 'ねこ'], ['買い物', 'かいもの'], ['犬／猫', 'いぬ／ねこ'], ['〜げんか [夫婦〜]', '〜げんか [ふうふ〜]'], ['十', 'じゅう / とお'], ['預金', 'よきん[〜こうざ]'], ['本', null],
  ])('gives up on %s', (word, reading) => {
    expect(takeApart(word, reading)).toBeNull();
  });
});

describe('wrongReadings', () => {
  const EAT = kanji('食', ['ショク'], ['た・べる', 'く・う']);
  const verbs = [read('食べます', 'たべます'), read('飲みます', 'のみます'), read('見ます', 'みます'), read('来ます', 'きます')];

  it("keeps the word's own kana, so they give nothing away", () => {
    expect(offered(verbs[0], verbs, [EAT])).toEqual(new Set(['のべます', 'みべます', 'きべます']));
  });

  it("never offers another reading of the word's kanji, voiced or not", () => {
    const level = [read('開く', 'ひらく'), read('空く', 'あく'), read('書く', 'かく'), read('聞く', 'きく'), read('引く', 'ひく')];
    expect(offered(level[0], level, [kanji('開', ['カイ'], ['ひら・く', 'あ・く'])])).toEqual(new Set(['かく', 'きく', 'ひく']));
    const nouns = [read('木', 'き'), read('気', 'ぎ'), read('目', 'め'), read('手', 'て'), read('歯', 'は')];
    expect(offered(nouns[0], nouns, [kanji('木', ['モク'], ['き'])])).not.toContain('ぎ');
  });

  it('never offers a reading that the kanji give when put together', () => {
    const level = [read('学校', 'がっこう'), read('楽校', 'がくこう'), read('先生', 'せんせい'), read('電車', 'でんしゃ'), read('会社', 'かいしゃ')];
    const known = [kanji('学', ['ガク'], ['まな・ぶ']), kanji('校', ['コウ'], [])];
    expect(offered(level[0], level, known)).toEqual(new Set(['せんせい', 'でんしゃ', 'かいしゃ']));
  });

  it('never offers another reading the level lists for the same spelling', () => {
    const level = [read('私', 'わたし'), read('私', 'わたくし'), ...['いぬ', 'ねこ', 'とり'].map((r, i) => read('犬猫鳥'[i], r))];
    expect(offered(level[0], level, [kanji('私', ['シ'], [])])).toEqual(new Set(['いぬ', 'ねこ', 'とり']));
  });

  it('takes whole readings, not pieces, for a word without kana of its own', () => {
    const level = [read('大人', 'おとな'), read('大好き', 'だいすき'), read('学生', 'がくせい'), read('練習する', 'れんしゅうする'), read('元気[な]', 'げんき[な]')];
    expect(offered(level[0], level, [kanji('大', ['ダイ'], ['おお・きい']), kanji('人', ['ジン'], ['ひと'])])).toEqual(
      new Set(['がくせい', 'れんしゅう', 'げんき'])
    );
  });

  it('gives up when a kanji is not known, or the level has too few words', () => {
    expect(wrongReadings(verbs[0], verbs, kanjiReadings([]), seeded())).toBeNull();
    expect(wrongReadings(verbs[0], verbs.slice(0, 3), kanjiReadings([EAT]), seeded())).toBeNull();
  });
});

describe('questions on readings', () => {
  const known = '犬猫鳥馬'.split('').map((k) => kanji(k, [], []));
  const words = [['犬', 'いぬ', 'dog'], ['猫', 'ねこ', 'cat'], ['鳥', 'とり', 'bird'], ['馬', 'うま', 'horse']];

  it('mixes readings with meanings, and never asks how a suffix is read', () => {
    const vocab = (pos: string): VocabItem[] => words.map(([word, reading, meaning], i) => ({
      uid: `n5-vocab-1-${i}`, level: 'N5', section: 'vocab', lesson: 1, word, reading, meaning, pos,
    }));
    const kinds = (pos: string) =>
      new Set(Array.from({ length: 20 }, (_, i) => wordQuestions(vocab(pos), vocab(pos), kanjiReadings(known), seeded(i + 1))).flat().map((q) => q.kind));
    expect(kinds('noun')).toEqual(new Set(['word-to-meaning', 'meaning-to-word', 'reading']));
    expect(kinds('suffix')).toEqual(new Set(['word-to-meaning', 'meaning-to-word']));
  });

  it('asks a kanji for its meaning, or how a word with it is read', () => {
    const level = words.map(([word, reading, meaning]) =>
      kanji(word, [], [], { meaning, compounds: [{ word: `${word}の`, reading: `${reading}の`, meaning: `of a ${meaning}` }] }));
    const questions = Array.from({ length: 20 }, (_, i) => kanjiQuestions(level, level, kanjiReadings(level), seeded(i + 1))).flat();
    expect(new Set(questions.map((q) => q.kind))).toEqual(new Set(['kanji-to-meaning', 'reading']));
    for (const q of questions) {
      const [, reading, meaning] = words.find(([w]) => q.uid.endsWith(w))!;
      expect(q.options[q.correct]).toBe(q.kind === 'reading' ? `${reading}の` : meaning);
      expect(new Set(q.options).size).toBe(4);
    }
  });

  it('asks only the meaning of a kanji without complete example words', () => {
    const level = words.map(([word, , meaning]) => kanji(word, [], [], { meaning, compounds: [{ word: `${word}の`, reading: null, meaning: null }] }));
    const questions = kanjiQuestions(level, level, kanjiReadings(level), seeded());
    expect(questions.map((q) => q.kind)).toEqual(Array(4).fill('kanji-to-meaning'));
  });
});
