import type { VocabItem } from '../../types/japanese';
import { meaningKeys, quizMeaning } from './meaning';
import { Candidate, pickWrong } from './meaningOptions';
import { pickOne, Question, QUESTIONS_PER_QUIZ, QuestionKind, Random, shuffle } from './question';
import { KanjiReadings, readingOptions, takeApart } from './readings';

/** The quiz on a vocabulary lesson: what a word means, which word means this, and how it is read. Pure. */

const SHAPES = [/[〜～]/, /[／/]/, /ます$/, /する$/, /^[ァ-ヶー・]+$/];
/** Asked for their meaning only: they are not read on their own. */
const NO_READING = /^(particle|prefix|suffix|expression|pattern)$/;

/**
 * 宛[友人〜] "addressed to [a friend]": a note in the question and in one option only would point at
 * the answer, so options go without theirs. Kept when nothing else is left, or two would be the same.
 */
function withoutNotes(options: string[]): string[] {
  const bare = options.map((o) => o.replace(/\s*[[［][^\]］]*[\]］]\s*/g, ' ').replace(/ ([,;])/g, '$1').trim());
  return bare.every(Boolean) && new Set(bare).size === bare.length ? bare : options;
}

const candidates = new WeakMap<VocabItem, Candidate>();

/** Kept, because a quiz on all levels needs every word once per level. */
function toCandidate(item: VocabItem): Candidate {
  const known = candidates.get(item);
  if (known) return known;
  const pos = item.pos ?? '';
  const candidate = {
    uid: item.uid,
    text: item.word,
    reading: item.reading,
    meaning: quizMeaning(item.meaning),
    gloss: item.meaning,
    group: /^verb-[a-z]+( \/ verb-[a-z]+)*$/.test(pos) ? 'verb' : pos,
    shape: SHAPES.map((re) => (re.test(item.word) ? '1' : '0')).join(''),
    ...meaningKeys(item.meaning),
  };
  candidates.set(item, candidate);
  return candidate;
}

/**
 * Up to ten questions on random words of the lesson, of mixed kinds. A word that can't get three
 * safe wrong options of any kind is left out. `mix` is every word the quiz covers, at all its levels.
 */
export function wordQuestions(
  lesson: VocabItem[],
  level: VocabItem[],
  readings: KanjiReadings,
  random: Random,
  count = QUESTIONS_PER_QUIZ,
  mix = level
): Question[] {
  const inLevel = level.map(toCandidate).filter((c) => c.meaning);
  const inMix = mix === level ? inLevel : mix.map(toCandidate);
  const byUid = new Map(inLevel.map((c) => [c.uid, c]));
  const readable = level
    .filter((w) => !NO_READING.test(w.pos ?? ''))
    .map((w) => takeApart(w.word, w.reading))
    .filter((w) => w !== null);

  /** 空 is そら "sky" or から "empty": the question has to say which. */
  const isAmbiguous = (item: VocabItem) => mix.some((w) => w.word === item.word && w.reading !== item.reading);

  const ask = (item: VocabItem, kind: QuestionKind): Question | null => {
    const about = { word: item.word, reading: item.reading, meaning: quizMeaning(item.meaning) };
    if (kind === 'reading') {
      const word = readable.find((w) => w.word === item.word && w.reading === item.reading);
      const options = word && readingOptions(word, readable, readings, random);
      return options ? { uid: item.uid, kind, prompt: item.word, hint: isAmbiguous(item) ? about.meaning : undefined, ...options, about } : null;
    }
    const answer = byUid.get(item.uid);
    const wrong = answer && pickWrong(answer, inLevel, random, inMix);
    if (!answer || !wrong) return null;
    const toMeaning = kind === 'word-to-meaning';
    const options = shuffle([answer, ...wrong], random);
    return {
      uid: item.uid,
      kind,
      prompt: toMeaning ? item.word : answer.meaning,
      promptReading: toMeaning && isAmbiguous(item) ? item.reading : undefined,
      options: withoutNotes(options.map((c) => (toMeaning ? c.meaning : c.text))),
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
