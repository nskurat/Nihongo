import { describe, expect, it } from 'vitest';
import { pickJapaneseVoice } from '../speech';

const v = (name: string, lang = 'ja-JP', localService = true) => ({ name, lang, localService });

describe('pickJapaneseVoice', () => {
  it('prefers Kyoko over the novelty voices listed before it', () => {
    expect(pickJapaneseVoice([v('Eddy (Japanese (Japan))'), v('Kyoko'), v('Sandy (Japanese (Japan))')])?.name).toBe('Kyoko');
  });

  it('prefers an on-device voice to an online one', () => {
    expect(pickJapaneseVoice([v('Google 日本語', 'ja-JP', false), v('Kyoko')])?.name).toBe('Kyoko');
  });

  it('uses an online voice before a novelty one', () => {
    expect(pickJapaneseVoice([v('Rocko (Japanese (Japan))'), v('Google 日本語', 'ja-JP', false)])?.name).toBe('Google 日本語');
  });

  it("accepts Android's ja_JP and returns null without a Japanese voice", () => {
    expect(pickJapaneseVoice([v('Samantha', 'en-US'), v('Japanese Japan', 'ja_JP')])?.name).toBe('Japanese Japan');
    expect(pickJapaneseVoice([v('Samantha', 'en-US')])).toBeNull();
  });
});
