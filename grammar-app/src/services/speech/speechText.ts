/**
 * Turns the study data's display text into something a speech engine reads naturally.
 * Pure: the data mixes in notation (`[な]`, `〜`, `／`, `→`) that must not be spoken.
 */

const JA = '[\\u3040-\\u30ff\\u3400-\\u9fff々]';
const SPACE_BETWEEN_JA = new RegExp(`(${JA})\\s+(?=${JA})`, 'g');

function clean(text: string): string {
  return text
    // 2〜3年 is a range: 二から三年, never 二十三年.
    .replace(/(\d)[〜～~](?=\d)/g, '$1から')
    .replace(/[〜～~]/g, '')
    .replace(/\s*[／/→]\s*/g, '、')
    // A dialogue's "…ですか。…はい" already pauses at the full stop.
    .replace(/([。？！?!])\s*…+/g, '$1')
    .replace(/…+/g, '、')
    .replace(SPACE_BETWEEN_JA, '$1')
    .replace(/、{2,}/g, '、')
    .replace(/、(?=[。？！])/g, '')
    .replace(/^[、。\s]+|[、\s]+$/g, '');
}

/**
 * A vocab word or kanji compound. Speaks the stored reading, not the kanji, so 辛い is
 * never guessed as からい when the row means つらい. Bracketed usage notes are dropped
 * (`こえ [しみんの〜]` → こえ) unless they are the whole entry.
 */
export function wordSpeech(word: string, reading?: string | null): string {
  const source = reading || word;
  const withoutNotes = clean(source.replace(/\[[^\]]*\]|（[^）]*）|\([^)]*\)/g, ''));
  return withoutNotes || clean(source.replace(/[[\]（）()]/g, ''));
}

/** An example sentence: annotations in round brackets (`（II）`, `(Proverb)`) are dropped. */
export function sentenceSpeech(sentence: string): string {
  return clean(sentence.replace(/（[^）]*）|\([^)]*\)/g, ''));
}
