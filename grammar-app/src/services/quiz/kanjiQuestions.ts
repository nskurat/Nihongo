import type { KanjiItem } from '../../types/japanese';
import { meaningKeys, quizMeaning } from './meaning';
import { Candidate, pickWrong } from './meaningOptions';
import { pickOne, Question, QUESTIONS_PER_QUIZ, Random, shuffle } from './question';
import { KanjiReadings, readingOptions, takeApart } from './readings';

/** The quiz on a kanji lesson: what a kanji means, and how a word with it is read. Pure. */

const toCandidate = (item: KanjiItem): Candidate => ({
  uid: item.uid,
  text: item.kanji,
  // Kanji share readings all the time; that does not make them the same word.
  reading: item.uid,
  meaning: quizMeaning(item.meaning),
  gloss: item.meaning,
  group: '',
  shape: '',
  ...meaningKeys(item.meaning),
});

const wordsWith = (item: KanjiItem) =>
  (item.compounds ?? []).flatMap((c) => {
    const parts = c.word.includes(item.kanji) ? takeApart(c.word, c.reading) : null;
    return parts ? [{ ...parts, meaning: c.meaning ?? '' }] : [];
  });

/** Up to ten questions on random kanji of the lesson, about half of them on a reading. */
export function kanjiQuestions(
  lesson: KanjiItem[],
  level: KanjiItem[],
  readings: KanjiReadings,
  random: Random,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const candidates = level.map(toCandidate).filter((c) => c.meaning);
  const byUid = new Map(candidates.map((c) => [c.uid, c]));
  const readable = level.flatMap(wordsWith);

  const askMeaning = (item: KanjiItem): Question | null => {
    const answer = byUid.get(item.uid);
    const wrong = answer && pickWrong(answer, candidates, random);
    if (!answer || !wrong) return null;
    const options = shuffle([answer, ...wrong], random);
    return {
      uid: item.uid,
      kind: 'kanji-to-meaning',
      prompt: item.kanji,
      options: options.map((c) => c.meaning),
      correct: options.indexOf(answer),
      about: {
        word: item.kanji,
        reading: [...(item.onyomi ?? []), ...(item.kunyomi ?? [])].join('、'),
        meaning: answer.meaning,
      },
    };
  };

  const askReading = (item: KanjiItem): Question | null => {
    const words = wordsWith(item);
    if (words.length === 0) return null;
    const word = pickOne(words, random);
    const options = readingOptions(word, readable, readings, random);
    if (!options) return null;
    const about = { word: word.word, reading: word.reading, meaning: quizMeaning(word.meaning) };
    return { uid: item.uid, kind: 'reading', prompt: word.word, ...options, about };
  };

  const questions: Question[] = [];
  for (const item of shuffle(lesson, random)) {
    if (questions.length === count) break;
    const [first, second] = random() < 0.5 ? [askMeaning, askReading] : [askReading, askMeaning];
    const question = first(item) ?? second(item);
    if (question) questions.push(question);
  }
  return questions;
}
