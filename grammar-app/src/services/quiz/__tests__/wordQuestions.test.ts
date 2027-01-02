import { describe, expect, it } from 'vitest';
import type { VocabItem } from '../../../types/japanese';
import { meaningKeys, overlaps, quizMeaning } from '../meaning';
import { Question, shuffle } from '../question';
import { kanjiReadings } from '../readings';
import { wordQuestions } from '../wordQuestions';
import { seeded } from './seeded';

let n = 0;
const word = (w: string, meaning: string, pos = 'noun', lesson = 1): VocabItem => ({
  uid: `n5-vocab-${lesson}-${++n}`, level: 'N5', section: 'vocab', lesson, word: w, reading: `${w}の読み`, pos, meaning,
});
/** Without known kanji no reading is asked, so these test the meaning questions alone. */
const NO_KANJI = kanjiReadings([]);
const right = (q: Question) => q.options[q.correct];
/** Every option offered for `item` over many quizzes. */
const optionsFor = (item: VocabItem, level: VocabItem[]) =>
  new Set(Array.from({ length: 60 }, (_, i) => wordQuestions([item], level, NO_KANJI, seeded(i + 1))).flat().flatMap((q) => q.options));

const PLAIN = [word('犬', 'dog'), word('猫', 'cat'), word('鳥', 'bird'), word('魚', 'fish'), word('馬', 'horse')];

describe('quizMeaning', () => {
  it.each([
    ['to push, to press', 'to push, to press'],
    ['lunch (same as 昼ご飯 (ひるごはん))', 'lunch'],
    ['now (same as 今 (いま)), present', 'now, present'],
    ['house; home -- polite word for 家 (いえ) --', 'house; home'],
    ['-- humble expression for あげる --', ''],
    ['words that begin with こ and そ', ''],
    ['policeman (friendly term)', 'policeman (friendly term)'],
    ['device, trick, mechanism, gadget, (small) scale, half finished, commencement', 'device, trick, mechanism, gadget, (small) scale'],
    ['search (esp. for someone or something missing, investigation)', 'search'],
  ])('%s', (meaning, shown) => {
    expect(quizMeaning(meaning)).toBe(shown);
  });
});

describe('meaningKeys', () => {
  const same = (a: string, b: string) => overlaps(meaningKeys(a).senses, meaningKeys(b).senses);
  it('finds a shared sense whatever its wording', () => {
    expect(same('to refuse, to decline', 'Decline (an offer)')).toBe(true);
    expect(same('to refuse', 'to accept')).toBe(false);
  });
  it('gives related words the same stem', () => {
    expect(overlaps(meaningKeys('to improve').stems, meaningKeys('improvement').stems)).toBe(true);
  });
});

describe('wordQuestions', () => {
  it('asks each word once, at most ten, with four different options, one of them right', () => {
    const level = Array.from({ length: 26 }, (_, i) => word(`語${i}`, String.fromCharCode(97 + i).repeat(4)));
    const questions = wordQuestions(level, level, NO_KANJI, seeded());
    expect(questions).toHaveLength(10);
    expect(new Set(questions.map((q) => q.uid)).size).toBe(10);
    expect(new Set(questions.map((q) => q.kind)).size).toBe(2);
    for (const q of questions) {
      const item = level.find((w) => w.uid === q.uid)!;
      expect(new Set(q.options).size).toBe(4);
      expect([q.prompt, right(q)].sort()).toEqual([item.word, item.meaning].sort());
    }
  });

  it('asks only the lesson, with wrong options from the whole level', () => {
    const lesson = [word('本', 'book', 'noun', 2)];
    const questions = wordQuestions(lesson, [...PLAIN, ...lesson], NO_KANJI, seeded());
    expect(questions.map((q) => q.uid)).toEqual([lesson[0].uid]);
  });

  it('never offers a synonym, a related word or another word class', () => {
    const refuse = word('断る', 'to refuse, to decline', 'verb-godan');
    const unfair = [
      word('拒む', 'to refuse', 'verb-godan'),
      word('下がる', 'to decline, to drop', 'verb-godan'),
      word('落とす', 'to drop', 'verb-godan'), // shares "drop" with a word that shares "decline"
      word('拒否する', 'refusal', 'verb-irregular'),
      word('走り', 'running', 'noun'),
    ];
    const fair = [word('歩く', 'to walk', 'verb-godan'), word('食べる', 'to eat', 'verb-ichidan'), word('来る', 'to come', 'verb-irregular')];
    const options = optionsFor(refuse, [refuse, ...unfair, ...fair]);
    for (const w of unfair) for (const text of [w.word, w.meaning]) expect(options).not.toContain(text);
    expect(options).toContain('to walk');
  });

  it('treats a word named in the gloss, or written the same, as a synonym', () => {
    const ask = word('尋ねる', 'to inquire (same as 質問する)', 'noun');
    const named = word('質問する', 'to pose questions');
    const twin = word('尋ねる', 'to visit');
    const options = optionsFor(ask, [ask, named, twin, ...PLAIN]);
    for (const text of [named.word, named.meaning, twin.meaning]) expect(options).not.toContain(text);
  });

  it('in a mix, never offers what another level would make right', () => {
    const sore = word('痛い', 'painful, sore');
    const spicy = word('辛い', 'spicy');
    const other = { ...word('辛い', 'painful, bitter'), reading: 'つらい' };
    const level = [sore, spicy, ...PLAIN];
    const offered = (item: VocabItem, mix: VocabItem[]) =>
      new Set(Array.from({ length: 60 }, (_, i) => wordQuestions([item], level, NO_KANJI, seeded(i + 1), 10, mix)).flat().flatMap((q) => q.options));
    expect(offered(sore, level)).toContain('辛い');
    expect(offered(sore, [...level, other])).not.toContain('辛い');
    expect(offered(spicy, [...level, other])).not.toContain('painful, sore');
  });

  it('shows how a word is read when the mix has the same spelling with another reading', () => {
    const empty = { ...word('空', 'empty'), reading: 'から' };
    const sky = { ...word('空', 'sky'), reading: 'そら' };
    const asked = (mix: VocabItem[]) =>
      Array.from({ length: 20 }, (_, i) => wordQuestions([empty], [empty, ...PLAIN], NO_KANJI, seeded(i + 1), 10, mix)).flat()
        .filter((q) => q.kind === 'word-to-meaning').map((q) => q.promptReading);
    expect(new Set(asked([empty, sky, ...PLAIN]))).toEqual(new Set(['から']));
    expect(new Set(asked([empty, ...PLAIN]))).toEqual(new Set([undefined]));
  });

  it('leaves bracketed notes out of the options, which they would give away', () => {
    const jilt = word('振る[彼女を〜]', 'jilt [a girlfriend]');
    for (const option of optionsFor(jilt, [jilt, ...PLAIN])) expect(option).not.toMatch(/[[\]]/);
  });

  it('does not offer two wrong options that mean the same', () => {
    const level = [word('本', 'book'), word('犬', 'dog'), word('ワンちゃん', 'dog'), word('猫', 'cat')];
    expect(wordQuestions([level[0]], level, NO_KANJI, seeded())).toEqual([]);
  });

  it('leaves out a word whose class is too small', () => {
    const san = word('〜さん', 'Mr., Ms.', 'suffix');
    expect(wordQuestions([san], [san, ...PLAIN], NO_KANJI, seeded())).toEqual([]);
  });

  it('keeps loanwords and ます forms from standing out when the level has more of them', () => {
    const loan = word('パン', 'bread');
    const loans = [word('バス', 'bus'), word('ペン', 'pen'), word('カメラ', 'camera')];
    const options = optionsFor(loan, [loan, ...PLAIN, ...loans]);
    expect(options).toContain('カメラ');
    for (const w of PLAIN) expect(options).not.toContain(w.word);
  });
});

it('shuffle keeps every item and leaves the input alone', () => {
  const input = [1, 2, 3, 4, 5];
  expect([...shuffle(input, seeded())].sort()).toEqual(input);
  expect(input).toEqual([1, 2, 3, 4, 5]);
});
