import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Appends the reviewed words and kanji in scripts/batches/missing-words-2027-01.json to the end of
 * their lessons, so no uid moves. An entry its level already has is skipped: running it again
 * changes nothing.
 *
 *   npx tsx scripts/add-missing-words.ts
 */

type Row = Record<string, unknown>;
type Entry = Row & { lesson: string };

const batch = JSON.parse(readFileSync('scripts/batches/missing-words-2027-01.json', 'utf-8')) as Record<'vocab' | 'kanji', Entry[]>;

for (const section of ['vocab', 'kanji'] as const) {
  for (const { lesson: place, ...fields } of batch[section]) {
    const [level, lesson] = place.split('-');
    const path = `grammar-app/src/data/${level}/${section}.json`;
    const file = JSON.parse(readFileSync(path, 'utf-8')) as Record<string, Row[]>;
    const same = (row: Row) => (section === 'kanji' ? row.kanji === fields.kanji : row.word === fields.word && row.reading === fields.reading);
    if (Object.values(file).flat().some(same)) continue;
    const rows = file[lesson];
    const uid = `${level}-${section}-${lesson}-${rows.length + 1}`;
    const link = section === 'kanji' ? { strokeOrderLink: `https://jisho.org/search/${encodeURIComponent(String(fields.kanji))}%23kanji` } : {};
    rows.push({ uid, level: level.toUpperCase(), section, lesson: Number(lesson), ...fields, ...link });
    writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
    console.log(`${uid} ${String(fields.word ?? fields.kanji)}`);
  }
}
