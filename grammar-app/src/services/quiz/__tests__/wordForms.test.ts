import { describe, expect, it } from 'vitest';
import type { VocabItem } from '../../../types/japanese';
import { formQuestion, FORMS_PER_QUIZ, vocabQuiz } from '../formQuestions';
import type { FormKind } from '../question';
import { kanjiReadings } from '../readings';
import { inflect, masuForm, rightForm, wrongForms } from '../wordForms';
import { seeded } from './seeded';

let n = 0;
const word = (w: string, reading: string, pos: string, lesson = 1, level: 'N5' | 'N4' | 'N3' = 'N5'): VocabItem => ({
  uid: `${level.toLowerCase() as 'n5'}-vocab-${lesson}-${++n}`, level, section: 'vocab', lesson, word: w, reading, pos, meaning: 'to do it',
});
const V = 'verb-godan';
const forms = (w: string, reading: string, pos: string) => {
  const word_ = inflect(word(w, reading, pos))!;
  return word_.forms.map((f) => rightForm(word_.word, word_.class, f)).join(' ');
};

describe('right forms', () => {
  it.each([
    ['買います', 'かいます', V, '買って 買った 買わない 買う'],
    ['待ちます', 'まちます', V, '待って 待った 待たない 待つ'],
    ['取る', 'とる', V, '取って 取った 取らない 取る'],
    ['飲みます', 'のみます', V, '飲んで 飲んだ 飲まない 飲む'],
    ['遊びます', 'あそびます', V, '遊んで 遊んだ 遊ばない 遊ぶ'],
    ['死ぬ', 'しぬ', V, '死んで 死んだ 死なない 死ぬ'],
    ['書きます', 'かきます', V, '書いて 書いた 書かない 書く'],
    ['泳ぐ', 'およぐ', V, '泳いで 泳いだ 泳がない 泳ぐ'],
    ['話します', 'はなします', V, '話して 話した 話さない 話す'],
    ['行きます', 'いきます', V, '行って 行った 行かない 行く'],
    ['うまくいきます', 'うまくいきます', V, 'うまくいって うまくいった うまくいかない うまくいく'],
    ['帰ります', 'かえります', V, '帰って 帰った 帰らない 帰る'],
    ['あります', 'あります', V, 'あって あった ある'],
    ['食べます', 'たべます', 'verb-ichidan', '食べて 食べた 食べない 食べる'],
    ['でます', 'でます', 'verb-ichidan', 'でて でた でない でる'],
    ['勉強します', 'べんきょうします', 'verb-irregular', '勉強して 勉強した 勉強しない 勉強する'],
    ['来ます', 'きます', 'verb-irregular', 'きて きた こない くる'],
    ['高い', 'たかい', 'i-adjective', '高くない 高かった'],
    ['いい', 'いい', 'i-adjective', 'よくない よかった'],
    ['かわいい', 'かわいい', 'i-adjective', 'かわいくない かわいかった'],
  ])('%s', (w, reading, pos, expected) => {
    expect(forms(w, reading, pos)).toBe(expected);
  });

  it.each([
    ['いらっしゃいます', 'いらっしゃいます', V],
    ['住んでいます', 'すんで います', 'verb-ichidan'],
    ['落る', 'おちる', 'verb-ichidan'],
    ['広い／狭い', 'ひろい／せまい', 'i-adjective'],
    ['有名[な]', 'ゆうめい[な]', 'na-adjective'],
    ['本', 'ほん', 'noun'],
  ])('leaves out %s', (w, reading, pos) => {
    expect(inflect(word(w, reading, pos))).toBeNull();
  });
});

describe('form questions', () => {
  it('offers the usual mistakes, never the right form twice', () => {
    expect(wrongForms('飲む', 'godan', 'te-form').slice(0, 3)).toEqual(['飲みて', '飲んて', '飲って']);
    expect(wrongForms('食べる', 'ichidan', 'nai-form')).toContain('食べらない');
    expect(wrongForms('高い', 'adjective', 'adjective-past')).toContain('高いかった');
    for (const ending of 'うくぐすつぬぶむる') {
      for (const form of ['te-form', 'ta-form', 'nai-form', 'dictionary-form'] as FormKind[]) {
        const wrong = wrongForms(`読${ending}`, 'godan', form);
        expect(new Set(wrong).size).toBeGreaterThanOrEqual(3);
        expect(wrong).not.toContain(rightForm(`読${ending}`, 'godan', form));
      }
    }
  });

  it('asks for the dictionary form from the ます form, and shows readings in kana', () => {
    const q = formQuestion(inflect(word('降りる', 'おりる', 'verb-ichidan'))!, 'dictionary-form', seeded())!;
    expect(q).toMatchObject({ prompt: '降ります', promptReading: 'おります', hint: 'to do it', about: { word: '降りる', reading: 'おりる' } });
    expect(q.options[q.correct]).toBe('降りる');
    expect(masuForm('来る', 'kuru')).toBe('きます');
  });
});

describe('vocabQuiz', () => {
  const NO_KANJI = kanjiReadings([]);
  const KINDS = /form$|^adjective/;
  const level = (l: 'N5' | 'N4' | 'N3') =>
    Array.from({ length: 20 }, (_, i) => i + 1).flatMap((lesson) => [
      word('飲む', 'のむ', V, lesson, l), word('食べる', 'たべる', 'verb-ichidan', lesson, l), word('高い', 'たかい', 'i-adjective', lesson, l),
    ]);
  const asked = (l: 'N5' | 'N4' | 'N3', lesson: number, from = lesson) => {
    const words = level(l);
    return Array.from({ length: 40 }, (_, i) => vocabQuiz(words, { from, to: lesson }, NO_KANJI, seeded(i + 1)).filter((q) => KINDS.test(q.kind)));
  };
  const kinds = (l: 'N5' | 'N4' | 'N3', lesson: number) => [...new Set(asked(l, lesson).flat().map((q) => q.kind))].sort();

  it('asks an N5 form only once its grammar lesson has taught it', () => {
    expect(kinds('N5', 9)).toEqual([]);
    expect(kinds('N5', 10)).toEqual(['adjective-negative']);
    expect(kinds('N5', 12)).toEqual(['adjective-negative', 'adjective-past']);
    expect(kinds('N5', 14)).toEqual(['adjective-negative', 'adjective-past', 'dictionary-form', 'te-form']);
    expect(kinds('N5', 17)).toContain('nai-form');
    expect(kinds('N5', 17)).not.toContain('ta-form');
    expect(kinds('N5', 19)).toContain('ta-form');
  });

  it('asks all forms at N4 and none from N3 up', () => {
    expect(kinds('N4', 1)).toHaveLength(6);
    expect(kinds('N3', 10)).toEqual([]);
  });

  it("takes two from the lesson and one from earlier, or all from the lesson when it is the first", () => {
    const lessons = (lesson: number) => asked('N4', lesson).map((qs) => qs.filter((q) => q.uid.split('-')[2] === String(lesson)).length);
    expect(asked('N4', 5).every((qs) => qs.length === FORMS_PER_QUIZ)).toBe(true);
    expect(new Set(lessons(5))).toEqual(new Set([2]));
    expect(new Set(lessons(1))).toEqual(new Set([3]));
    expect(asked('N4', 5).flat().every((q) => Number(q.uid.split('-')[2]) <= 5)).toBe(true);
  });

  it('over several lessons, asks the forms the last one knows, on words from all of them', () => {
    const forms = asked('N5', 12, 1);
    expect(forms.every((qs) => qs.length === FORMS_PER_QUIZ)).toBe(true);
    expect([...new Set(forms.flat().map((q) => q.kind))].sort()).toEqual(['adjective-negative', 'adjective-past']);
    const lessons = forms.flat().map((q) => Number(q.uid.split('-')[2]));
    expect([...new Set(lessons)].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  });

  it('never asks about the same word twice', () => {
    const words = level('N4');
    for (let i = 1; i < 30; i++) {
      const uids = vocabQuiz(words, { from: 4, to: 4 }, NO_KANJI, seeded(i)).map((q) => q.uid);
      expect(new Set(uids).size).toBe(uids.length);
    }
  });
});
