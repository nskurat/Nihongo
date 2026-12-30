import { describe, expect, it } from 'vitest';
import { sentenceSpeech, wordSpeech } from '../speechText';

describe('wordSpeech', () => {
  it.each([
    ['行きます', 'いきます', 'いきます'],
    ['きれい[な]', 'きれい[な]', 'きれい'],
    ['声 [市民の〜]', 'こえ [しみんの〜]', 'こえ'],
    ['[〜を]見せてください', '[〜を]みせてください', 'みせてください'],
    ['男の人／女の人', 'おとこのひと／おんなのひと', 'おとこのひと、おんなのひと'],
    ['おなかが すきました', 'おなかが すきました', 'おなかがすきました'],
    ['〜さん', '〜さん', 'さん'],
    ['恐れ入りますが、……。', 'おそれいりますが、……。', 'おそれいりますが。'],
    ['（も）', '（も）', 'も'],
  ])('%s is spoken as its reading, without notation', (word, reading, spoken) => {
    expect(wordSpeech(word, reading)).toBe(spoken);
  });

  it('falls back to the word when a compound has no reading', () => {
    expect(wordSpeech('本気', null)).toBe('本気');
  });
});

describe('sentenceSpeech', () => {
  it.each([
    ['来週、大阪へ行きます。', '来週、大阪へ行きます。'],
    ['ケンさんは会社員ですか。…はい、そうです。', 'ケンさんは会社員ですか。はい、そうです。'],
    ['書きます（I）・食べます（II）', '書きます・食べます'],
    ['笑う門には福来たる。(Proverb)', '笑う門には福来たる。'],
    ['見て → 見た、して → した', '見て、見た、して、した'],
    ['収入が2〜3年で倍になる。', '収入が2から3年で倍になる。'],
  ])('%s', (sentence, spoken) => {
    expect(sentenceSpeech(sentence)).toBe(spoken);
  });
});
