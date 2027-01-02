import { readFileSync, writeFileSync } from 'node:fs';
import { gapProblem, type QuizGap } from './lib/grammarQuiz';

/**
 * Writes the hand-written quiz questions in scripts/batches/grammar-quiz/{n5,n4,n3,n2,n1}.json onto their
 * grammar rows. To correct a question, edit the batch and run this again; a row that is no longer
 * in the batch loses its questions. Deterministic and idempotent.
 *
 *   npx tsx scripts/add-grammar-quiz.ts
 *
 * N5 and N4 patterns are particles and endings, where a generated wrong option is often right too
 * (は and が), so every option there is chosen by hand. N3 to N1 generate theirs, except
 * for the points in their batch: the title is not found in the examples, or a generated option was also right.
 */

type Row = { uid: string; examples?: { jp: string; en: string }[]; quiz?: QuizGap[] };

const errors: string[] = [];
const files = ['n5', 'n4', 'n3', 'n2', 'n1'].map((level) => {
  const path = `grammar-app/src/data/${level}/grammar.json`;
  const file = JSON.parse(readFileSync(path, 'utf-8')) as Record<string, Row[]>;
  const batch = JSON.parse(readFileSync(`scripts/batches/grammar-quiz/${level}.json`, 'utf-8')) as Record<string, QuizGap[]>;
  const rows = Object.values(file).flat();
  const examples = new Set(rows.flatMap((r) => r.examples ?? []).map((e) => e.jp));
  const unknown = new Set(Object.keys(batch));
  for (const row of rows) {
    delete row.quiz;
    const gaps = batch[row.uid];
    if (!gaps) continue;
    unknown.delete(row.uid);
    for (const gap of gaps) {
      const problem = gapProblem(gap, row, examples);
      if (problem) errors.push(`${row.uid} ${gap.sentence}: ${problem}`);
    }
    row.quiz = gaps;
  }
  for (const uid of unknown) errors.push(`${uid}: no such row`);
  console.log(`${level}: ${rows.filter((r) => r.quiz).length} of ${rows.length} points have questions`);
  return { path, text: `${JSON.stringify(file, null, 2)}\n` };
});

if (errors.length > 0) {
  console.error(`${errors.join('\n')}\nNothing written.`);
  process.exit(1);
}
for (const { path, text } of files) writeFileSync(path, text);
