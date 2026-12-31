import { readFileSync, writeFileSync } from 'node:fs';
import { indexEntries, takesSuru, type JmdictEntry } from './lib/jmdictPos';
import type { SourceWord } from './lib/jlptContent';
import { takesSuruMark } from './lib/vocabPos';
import { ALSO_SURU, NOT_SURU } from './lib/suruWords';

/**
 * Sets `suru: true` on noun, な-adjective and adverb rows that also make a verb with する (勉強 →
 * 勉強する, 心配 → 心配する, びっくり → びっくりする), from JMdict's
 * `vs` tag (scripts/sources/jmdict-pos.json) with the reviewed exceptions in
 * scripts/lib/suruWords.ts. `pos` is unchanged; only the `suru` key is ever written or removed,
 * so uids are untouched. Deterministic and idempotent. Run after fill-vocab-pos.ts.
 *
 *   npx tsx scripts/mark-suru-words.ts [--dry-run]
 */

const DATA = 'grammar-app/src/data';
const DRY = process.argv.includes('--dry-run');

type Row = Record<string, unknown> & { word: string; reading: string; meaning: string; pos?: string; suru?: true };
const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf-8')) as T;

const index = indexEntries(readJson<JmdictEntry[]>('scripts/sources/jmdict-pos.json'));
const listSeqs = new Map<string, number[]>();
for (const w of readJson<SourceWord[]>('scripts/sources/jlpt-vocab.json')) {
  for (const form of new Set([w.kanji || w.kana, w.listKanji ?? ''])) {
    if (!form) continue;
    const key = `${form}|${w.kana}`;
    listSeqs.set(key, [...(listSeqs.get(key) ?? []), w.jmdictSeq]);
  }
}
const seqsFor = (word: string, reading: string) => listSeqs.get(`${word}|${reading}`) ?? [];

const unused = new Set([...NOT_SURU, ...ALSO_SURU]);
for (const level of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const path = `${DATA}/${level}/vocab.json`;
  const file = readJson<Record<string, Row[]>>(path);
  let marked = 0;
  let changed = 0;
  for (const row of Object.values(file).flat()) {
    const eligible = takesSuruMark(row.pos);
    const tagged = eligible && takesSuru(row, index, seqsFor);
    if (tagged ? NOT_SURU.has(row.word) : eligible && ALSO_SURU.has(row.word)) unused.delete(row.word);
    const suru = eligible && !NOT_SURU.has(row.word) && (tagged || ALSO_SURU.has(row.word));
    if (suru) marked++;
    if (suru === (row.suru === true)) continue;
    changed++;
    if (suru) row.suru = true;
    else delete row.suru;
  }
  console.log(`${level.toUpperCase()}: ${marked} する words, ${changed} row(s) ${DRY ? 'would change' : 'changed'}`);
  if (!DRY && changed) writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
}
if (unused.size) console.warn(`Exceptions that no longer match a row: ${[...unused].join(' ')}`);
