import { Question, QUESTIONS_PER_QUIZ, Random, shuffle } from './question';

/**
 * One quiz out of a quiz per level, with as many questions from each as possible: by size, N1 would
 * crowd out N5. Each question keeps the wrong options of its own level, so none stands out as
 * easier or harder than the rest. A word that several levels list is asked once. Pure.
 */
export function mixLevels(quizzes: Question[][], random: Random, count = QUESTIONS_PER_QUIZ): Question[] {
  // In random order, so the same level doesn't always get the extra question.
  const queues = shuffle(quizzes, random).map((questions) => [...questions]);
  const asked = new Set<string>();
  const mixed: Question[] = [];
  while (mixed.length < count && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      let next = queue.shift();
      while (next && asked.has(next.about.word)) next = queue.shift();
      if (!next || mixed.length === count) continue;
      asked.add(next.about.word);
      mixed.push(next);
    }
  }
  return shuffle(mixed, random);
}
