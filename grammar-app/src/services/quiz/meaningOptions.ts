import { MeaningKeys, overlaps } from './meaning';
import { OPTIONS, Random, shuffle } from './question';

/** Choosing wrong options for questions on meaning. Pure. */

export interface Candidate extends MeaningKeys {
  uid: string;
  /** The word or kanji. */
  text: string;
  reading: string;
  /** The meaning as shown; `gloss` is the meaning as written in the data. */
  meaning: string;
  gloss: string;
  /** Wrong options come from the same group: the word class. */
  group: string;
  /** How the word is written: a lone ます form, 〜 or loanword among the options would give the answer away. */
  shape: string;
}

/** "same as 質問する" in a gloss names a synonym that the English alone would not show. */
const mentions = (a: Candidate, b: Candidate): boolean => b.text.length > 1 && a.gloss.includes(b.text);

const sameWord = (a: Candidate, b: Candidate): boolean => a.text === b.text || a.reading === b.reading;

/** Three wrong options for the meaning that cannot also be right; null when the level has too few. */
export function pickWrong(answer: Candidate, level: Candidate[], random: Random): Candidate[] | null {
  // Words that share a sense with the answer lend it their other senses: with "refuse, decline"
  // in the level, "decline" is not a fair wrong option for "refuse".
  const stems = new Set(answer.stems);
  for (const c of level) {
    if (sameWord(c, answer) || overlaps(c.senses, answer.senses)) c.stems.forEach((s) => stems.add(s));
  }
  const pool = level.filter(
    (c) =>
      c.group === answer.group &&
      !sameWord(c, answer) &&
      !overlaps(c.senses, answer.senses) &&
      !overlaps(c.stems, stems) &&
      !mentions(c, answer) &&
      !mentions(answer, c)
  );
  const mixed = shuffle(pool, random);
  const wrong: Candidate[] = [];
  for (const c of [...mixed.filter((m) => m.shape === answer.shape), ...mixed.filter((m) => m.shape !== answer.shape)]) {
    // Two wrong options that mean the same would rule each other out.
    if (wrong.some((w) => sameWord(w, c) || overlaps(w.senses, c.senses) || overlaps(w.stems, c.stems))) continue;
    wrong.push(c);
    if (wrong.length === OPTIONS - 1) return wrong;
  }
  return null;
}
