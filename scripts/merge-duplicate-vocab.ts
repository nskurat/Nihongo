import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Merges a word listed twice in one lesson, moving as few rows as possible.
 *
 *   npx tsx scripts/merge-duplicate-vocab.ts <kept uid> <removed uid> <spelling to keep> [--dry-run]
 *
 * The kept row takes the spelling. Uids are positions, so the lesson's last row moves into the
 * removed row's place and every other row keeps its uid. Prints the uids that changed: they go
 * into store/aiCacheMigration.ts and services/progress/movedUids.ts.
 *
 * Run 2027-01 for 円い and 丸い: n5-vocab-10-15 n5-vocab-10-32 丸い
 */
interface Row extends Record<string, unknown> {
  uid: string;
  word: string;
  reading: string;
  meaning: string;
}

const [keptUid, removedUid, spelling] = process.argv.slice(2).filter((a) => a !== '--dry-run');
const [level, section, lesson] = (keptUid ?? '').split('-');
if (!spelling || section !== 'vocab' || !removedUid.startsWith(`${level}-vocab-${lesson}-`)) {
  throw new Error('usage: merge-duplicate-vocab.ts <kept uid> <removed uid> <spelling>, both in one vocab lesson');
}

const path = `grammar-app/src/data/${level}/vocab.json`;
const file = JSON.parse(readFileSync(path, 'utf-8')) as Record<string, Row[]>;
const rows = file[lesson];
const kept = rows.find((r) => r.uid === keptUid);
const removed = rows.find((r) => r.uid === removedUid);
if (!kept || !removed) throw new Error('no such row');
if (kept.reading !== removed.reading || kept.meaning !== removed.meaning) throw new Error('the rows differ in reading or meaning');
if (![kept.word, removed.word].includes(spelling)) throw new Error('the spelling is neither row\'s');

kept.word = spelling;
console.log(`${removedUid} -> ${keptUid} (${spelling})`);
const last = rows.pop()!;
if (last !== removed) {
  console.log(`${last.uid} -> ${removedUid} (${last.word})`);
  rows[rows.indexOf(removed)] = { ...last, uid: removedUid };
}
if (!process.argv.includes('--dry-run')) writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
