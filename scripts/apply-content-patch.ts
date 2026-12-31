import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { applyPatch, mergePatches, type LessonFile, type Patch } from './lib/contentPatch';

/**
 * Applies reviewed corrections to existing grammar, vocab or kanji rows.
 *
 *   npx tsx scripts/apply-content-patch.ts patch.json [more.json ...] [--dry-run]
 *
 * A patch is { "<uid>": { "<field>": <complete new value> } }. Only fields the row already has
 * can change, never uid, level, section, lesson or tags, so uids stay stable. Nothing is
 * written if any entry is rejected; running it again changes nothing.
 * The review process that produces patches: .claude/skills/content-review.
 */

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const patchFiles = args.filter((a) => !a.startsWith('--'));
if (patchFiles.length === 0) throw new Error('usage: apply-content-patch.ts patch.json [...] [--dry-run]');

const patch = mergePatches(patchFiles.map((path) => JSON.parse(readFileSync(path, 'utf-8')) as Patch));
const targets = ['n5', 'n4', 'n3', 'n2', 'n1']
  .flatMap((level) => ['grammar', 'vocab', 'kanji'].map((section) => `grammar-app/src/data/${level}/${section}.json`))
  .filter((path) => existsSync(path))
  .map((path) => {
    const raw = readFileSync(path, 'utf-8');
    return { path, raw, file: JSON.parse(raw) as LessonFile };
  });

const { changed, errors } = applyPatch(targets.map((t) => t.file), patch);
for (const line of changed) console.log(line);
if (errors.length > 0) {
  for (const line of errors) console.error(`rejected ${line}`);
  console.error('Nothing written.');
  process.exit(1);
}
if (!dryRun) {
  for (const { path, raw, file } of targets) {
    const next = `${JSON.stringify(file, null, 2)}\n`;
    // Compared as data, so a file nobody patched is never just reformatted.
    if (JSON.stringify(JSON.parse(raw)) !== JSON.stringify(file)) writeFileSync(path, next);
  }
}
console.log(`${dryRun ? 'Would change' : 'Changed'} ${changed.length} fields.`);
