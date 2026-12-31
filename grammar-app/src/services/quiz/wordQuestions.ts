import type { VocabItem } from '../../types/japanese';
import { meaningKeys, quizMeaning } from './meaning';
import { Candidate, pickWrong } from './meaningOptions';
import { pickOne, Question, QUESTIONS_PER_QUIZ, QuestionKind, Random, shuffle } from './question';
import { KanjiReadings, readingOptions, takeApart } from './readings';

/** The quiz on a vocabulary lesson: what a word means, which word means this, and how it is read. Pure. */

const SHAPES = [/[〜～]/, /[／/]/, /ます$/, /する$/, /^[ァ-ヶー・]+$/];
/** Asked for their meaning only: they are not read on their own. */
const NO_READING = /^(particle|prefix|suffix|expression|pattern)$/;

function toCandidate(item: VocabItem): Candidate {
  const pos = item.pos ?? '';
  return {
    uid: item.uid,
    text: item.word,
    reading: item.reading,
    meaning: quizMeaning(item.meaning),
    gloss: item.meaning,
    group: /^verb-[a-z]+( \/ verb-[a-z]+)*$/.test(pos) ? 'verb' : pos,
    shape: SHAPES.map((re) => (re.test(item.word) ? '1' : '0')).join(''),
    ...meaningKeys(item.meaning),
  };
}

/**
 * Up to ten questions on random words of the lesson, of mixed kinds. A word that can't get three
 * safe wrong options of any kind is left out.
 */
export function wordQuestions(
  lesson: VocabItem[],
  level: VocabItem[],
  readings: KanjiReadings,
  random: Random,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const candidates = level.map(toCandidate).filter((c) => c.meaning);
  const byUid = new Map(candidates.map((c) => [c.uid, c]));
  const readable = level
    .filter((w) => !NO_READING.test(w.pos ?? ''))
    .map((w) => takeApart(w.word, w.reading))
    .filter((w) => w !== null);

  const ask = (item: VocabItem, kind: QuestionKind): Question | null => {
    const about = { word: item.word, reading: item.reading, meaning: quizMeaning(item.meaning) };
    if (kind === 'reading') {
      const word = readable.find((w) => w.word === item.word && w.reading === item.reading);
      const options = word && readingOptions(word, readable, readings, random);
      return options ? { uid: item.uid, kind, prompt: item.word, ...options, about } : null;
    }
    const answer = byUid.get(item.uid);
    const wrong = answer && pickWrong(answer, candidates, random);
    if (!answer || !wrong) return null;
    const toMeaning = kind === 'word-to-meaning';
    const options = shuffle([answer, ...wrong], random);
    return {
      uid: item.uid,
      kind,
      prompt: toMeaning ? item.word : answer.meaning,
      options: options.map((c) => (toMeaning ? c.meaning : c.text)),
      correct: options.indexOf(answer),
      about,
    };
  };

  const questions: Question[] = [];
  for (const item of shuffle(lesson, random)) {
    if (questions.length === count) break;
    const meaningKind = pickOne<QuestionKind>(['word-to-meaning', 'meaning-to-word'], random);
    const kinds: QuestionKind[] = random() < 1 / 3 ? ['reading', meaningKind] : [meaningKind, 'reading'];
    const question = ask(item, kinds[0]) ?? ask(item, kinds[1]);
    if (question) questions.push(question);
  }
  return questions;
}
