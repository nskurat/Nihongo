import type { VocabItem } from '../../types/japanese';
import { meaningKeys } from './meaning';
import { Question, QUESTIONS_PER_QUIZ, Random, shuffle } from './question';
import { inflect } from './wordForms';

const withoutSuru = (text: string): string => text.replace(/^(.+)(する|します)$/, '$1');

/** Two words with a key in common count as the same: 晴れる and 晴れます, いす and 椅子, 研究 and 研究します. */
function wordKeys(item: VocabItem): string[] {
  const { word, reading } = inflect(item) ?? item;
  const sound = withoutSuru(reading);
  return [withoutSuru(word), ...[...meaningKeys(item.meaning).stems].map((stem) => `${sound}: ${stem}`)];
}

/**
 * One quiz out of a quiz per level, with as many questions from each as possible: by size, N1 would
 * crowd out N5. Each question keeps the wrong options of its own level, so none stands out as
 * easier or harder than the rest. A word that several levels list is asked once; `words` are the
 * vocabulary rows asked about, if any. Pure.
 */
export function mixLevels(quizzes: Question[][], words: VocabItem[], random: Random, count = QUESTIONS_PER_QUIZ): Question[] {
  const byUid = new Map(words.map((w) => [w.uid, w]));
  const asked = new Set<string>();
  /** Takes the question, unless its word was asked before. */
  const take = (question: Question): boolean => {
    const item = byUid.get(question.uid);
    const keys = item ? wordKeys(item) : [question.about.word];
    if (keys.some((k) => asked.has(k))) return false;
    keys.forEach((k) => asked.add(k));
    return true;
  };
  // In random order, so the same level doesn't always get the extra question.
  const queues = shuffle(quizzes, random).map((questions) => [...questions]);
  const mixed: Question[] = [];
  while (mixed.length < count && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      if (mixed.length === count) break;
      let next = queue.shift();
      while (next && !take(next)) next = queue.shift();
      if (next) mixed.push(next);
    }
  }
  return shuffle(mixed, random);
}
