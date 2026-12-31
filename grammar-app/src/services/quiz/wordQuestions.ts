import type { VocabItem } from '../../types/japanese';
import { MeaningKeys, meaningKeys, overlaps, quizMeaning } from './meaning';
import { OPTIONS, Question, QUESTIONS_PER_QUIZ, QuestionKind, Random, shuffle } from './question';

/** Questions on what a word means, in both directions. Pure. */

interface Candidate extends MeaningKeys {
  item: VocabItem;
  meaning: string;
  wordClass: string;
  /** How the word is written: a lone ます form, 〜 or loanword among the options would give the answer away. */
  shape: string;
}

function toCandidate(item: VocabItem): Candidate {
  const pos = item.pos ?? '';
  return {
    item,
    meaning: quizMeaning(item.meaning),
    wordClass: /^verb-[a-z]+( \/ verb-[a-z]+)*$/.test(pos) ? 'verb' : pos,
    shape: [/[〜～]/, /[／/]/, /ます$/, /する$/, /^[ァ-ヶー・]+$/].map((re) => (re.test(item.word) ? '1' : '0')).join(''),
    ...meaningKeys(item.meaning),
  };
}

/** "same as 質問する" in a gloss names a synonym that the English alone would not show. */
const mentions = (a: VocabItem, b: VocabItem): boolean => b.word.length > 1 && a.meaning.includes(b.word);

const sameWord = (a: VocabItem, b: VocabItem): boolean => a.word === b.word || a.reading === b.reading;

/** Three wrong options that cannot also be right; null when the level has too few. */
function pickWrong(answer: Candidate, level: Candidate[], random: Random): Candidate[] | null {
  // Words that share a sense with the answer lend it their other senses: with "refuse, decline"
  // in the level, "decline" is not a fair wrong option for "refuse".
  const stems = new Set(answer.stems);
  for (const c of level) {
    if (sameWord(c.item, answer.item) || overlaps(c.senses, answer.senses)) c.stems.forEach((s) => stems.add(s));
  }
  const pool = level.filter(
    (c) =>
      c.wordClass === answer.wordClass &&
      !sameWord(c.item, answer.item) &&
      !overlaps(c.senses, answer.senses) &&
      !overlaps(c.stems, stems) &&
      !mentions(c.item, answer.item) &&
      !mentions(answer.item, c.item)
  );
  const mixed = shuffle(pool, random);
  const wrong: Candidate[] = [];
  for (const c of [...mixed.filter((m) => m.shape === answer.shape), ...mixed.filter((m) => m.shape !== answer.shape)]) {
    // Two wrong options that mean the same would rule each other out.
    if (wrong.some((w) => sameWord(w.item, c.item) || overlaps(w.senses, c.senses) || overlaps(w.stems, c.stems))) continue;
    wrong.push(c);
    if (wrong.length === OPTIONS - 1) return wrong;
  }
  return null;
}

/**
 * Up to ten questions on random words of the lesson, about half in each direction. A word that
 * can't get three safe wrong options from its level and word class is left out.
 */
export function wordQuestions(
  lesson: VocabItem[],
  level: VocabItem[],
  random: Random,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const candidates = level.map(toCandidate).filter((c) => c.meaning);
  const byUid = new Map(candidates.map((c) => [c.item.uid, c]));
  const questions: Question[] = [];
  for (const item of shuffle(lesson, random)) {
    if (questions.length === count) break;
    const answer = byUid.get(item.uid);
    const wrong = answer && pickWrong(answer, candidates, random);
    if (!answer || !wrong) continue;
    const kind: QuestionKind = random() < 0.5 ? 'word-to-meaning' : 'meaning-to-word';
    const text = (c: Candidate) => (kind === 'word-to-meaning' ? c.meaning : c.item.word);
    const options = shuffle([answer, ...wrong], random);
    questions.push({
      uid: item.uid,
      kind,
      prompt: kind === 'word-to-meaning' ? answer.item.word : answer.meaning,
      options: options.map(text),
      correct: options.indexOf(answer),
    });
  }
  return questions;
}
