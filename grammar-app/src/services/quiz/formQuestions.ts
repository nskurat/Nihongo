import type { LevelType, VocabItem } from '../../types/japanese';
import type { LessonSpan } from '../../utils/decks';
import { quizMeaning } from './meaning';
import { FormKind, OPTIONS, pickOne, Question, QUESTIONS_PER_QUIZ, Random, shuffle } from './question';
import { KanjiReadings } from './readings';
import { inflect, InflectedWord, masuForm, rightForm, wrongForms } from './wordForms';
import { wordQuestions } from './wordQuestions';

/** Verb and adjective forms in a vocabulary quiz: "飲みます: which is the て-form?" Pure. */

/** In ten questions; longer quizzes have more. */
export const FORMS_PER_QUIZ = 3;
/** Of those, how many are about the quiz's own lessons when earlier ones have some too. */
const OWN_FORMS = 2;

/** The N5 grammar lesson that teaches each form. N4 knows them all; from N3 up they are no longer asked. */
const N5_LESSON: Record<FormKind, number> = {
  'adjective-negative': 10,
  'adjective-past': 12,
  'te-form': 14,
  'dictionary-form': 14,
  'nai-form': 17,
  'ta-form': 19,
};

function isTaught(form: FormKind, level: LevelType, lesson: number): boolean {
  return level === 'N4' || (level === 'N5' && lesson >= N5_LESSON[form]);
}

export function formQuestion({ item, class: kind, word, reading }: InflectedWord, form: FormKind, random: Random): Question | null {
  const meaning = quizMeaning(item.meaning);
  const right = rightForm(word, kind, form);
  const wrong = wrongForms(word, kind, form).slice(0, OPTIONS - 1);
  if (!meaning || wrong.length < OPTIONS - 1) return null;
  const options = shuffle([right, ...wrong], random);
  const fromMasu = form === 'dictionary-form';
  return {
    uid: item.uid,
    kind: form,
    prompt: fromMasu ? (kind === 'kuru' ? item.word.replace(/る$/, 'ます') : masuForm(word, kind)) : item.word,
    promptReading: fromMasu ? masuForm(reading, kind) : item.reading,
    hint: meaning,
    options,
    correct: options.indexOf(right),
    about: { word: right, reading: rightForm(reading, kind, form), meaning },
  };
}

/** Up to `count` questions, each on another word, on forms taught by this lesson. */
function formQuestions(words: VocabItem[], level: LevelType, lesson: number, random: Random, count: number): Question[] {
  const questions: Question[] = [];
  for (const item of shuffle(words, random)) {
    if (questions.length === count) break;
    const word = inflect(item);
    const forms = word?.forms.filter((f) => isTaught(f, level, lesson)) ?? [];
    const question = word && forms.length > 0 && formQuestion(word, pickOne(forms, random), random);
    if (question) questions.push(question);
  }
  return questions;
}

/**
 * The quiz on one or more vocabulary lessons: their words, and at N5 and N4 a few forms taught by the
 * last of them. Earlier lessons join in for the forms, because most N5 verbs are taught before the forms are.
 * `mix` is every word of a quiz on several levels; without `joinEarlier` only the lessons given are asked.
 */
export function vocabQuiz(
  words: VocabItem[],
  { from, to }: LessonSpan,
  readings: KanjiReadings,
  random: Random,
  mix = words,
  joinEarlier = true,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const share = (perTen: number) => Math.round((perTen * count) / QUESTIONS_PER_QUIZ);
  const maxForms = share(FORMS_PER_QUIZ);
  const own = words.filter((w) => w.lesson >= from && w.lesson <= to);
  if (own.length === 0) return [];
  const { level } = own[0];
  const earlier = formQuestions(joinEarlier ? words.filter((w) => w.lesson < from) : [], level, to, random, maxForms);
  const ownForms = formQuestions(own, level, to, random, Math.max(share(OWN_FORMS), maxForms - earlier.length));
  const forms = [...ownForms, ...earlier].slice(0, maxForms);
  const asked = new Set(forms.map((q) => q.uid));
  const rest = own.filter((w) => !asked.has(w.uid));
  return shuffle([...forms, ...wordQuestions(rest, words, readings, random, count - forms.length, mix)], random);
}
