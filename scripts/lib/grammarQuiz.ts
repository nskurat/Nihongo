/** Rules for the hand-written quiz questions on grammar rows (`quiz`). Used by add-grammar-quiz.ts and validate-content.ts. */

export interface QuizGap {
  /** One of the row's own examples, with the right answer marked: わたし【は】アンナです。 */
  sentence: string;
  /** Three options that can't be right here, given the example's translation. */
  wrong: string[];
}

interface Row {
  examples?: { jp: string }[];
}

const MARKED = /^([^【】]*)【([^【】]+)】([^【】]*)$/;

/** What is wrong with a question, or null. `examples` is every example sentence of the level. */
export function gapProblem({ sentence, wrong }: QuizGap, row: Row, examples: ReadonlySet<string>): string | null {
  const match = MARKED.exec(sentence);
  if (!match) return 'needs exactly one 【answer】';
  const [, before, answer, after] = match;
  if (!row.examples?.some((e) => e.jp === before + answer + after)) return 'is not one of the examples of this row';
  if (wrong.length !== 3 || new Set([answer, ...wrong]).size !== 4 || wrong.some((w) => !w.trim())) {
    return 'needs three wrong options that differ from each other and from the answer';
  }
  const alsoRight = wrong.find((w) => examples.has(before + w + after));
  return alsoRight ? `"${alsoRight}" also makes an example sentence` : null;
}
