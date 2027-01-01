---
name: content-review
description: Review and correct this portal's Japanese content in bulk — grammar points, vocab glosses, example sentences, kanji rows, or a sample of generated quiz questions or imported sentences. Use when asked to check material or explanations for mistakes, rephrase glosses, add or fix examples, do a "teacher check" of N items, or QA content after an import. For advice on one feature or level question, use japanese-teacher instead.
---

# Content review

Finds and fixes mistakes in many rows without moving or renumbering them. Judge the Japanese
through the `japanese-teacher` lens; this skill is the process around it.

## 1. Scope

- Read the matching entry and "Settled decisions" in `docs/backlog.md`. Don't reopen what is settled.
- Run a script for what a script can find: empty fields, duplicates, missing examples, English in
  a `jp` field, notation, leftover references. Readers are for meaning, not for counting.
- Two faults a script finds by comparing rows (both were common in 2027-01):
  - **Spelling with missing kana** (落る for 落ちる): the kanji's row lists the word's
    reading with more kana after the `・` (`お・ちる`) than the word is written with.
  - **Rare reading** (雷 as いかずち): a kanji row's compound and a vocab row share the spelling but not
    the reading. Many hits are fine (十 じゅう and とお), so judge each by its meaning.
- Say how many rows you will read. For a sample, pick it at random with a fixed seed and spread it
  over the levels, so the result says something about the rest.

## 2. Review: findings only, no edits

Export the rows to the scratchpad in batches of about 40 and read every row. Use parallel
subagents only if the user agreed to them; give each one batch, its own findings file and the
rules below. Check:

1. The Japanese is grammatical and natural, and **shows this exact point**, not a neighbour
   (`仕事が忙しい一方で` does not show 〜一方だ).
2. The English says what the Japanese says. Watch for a swapped main action (〜ながら), a neutral
   "if" turned counterfactual, and a reversed "let alone".
3. The explanation, structure and summary are right and agree with each other. Past errors were
   in who is elevated (keigo), who causes whom (causative), attachment rules, and "never" claims.
4. Typos, wrong readings, broken tables, textbook references or cast names, lesson numbers where
   the point's name would do.
5. Level: flag only a clear mismatch. Moving a row is a separate job.

One line per finding: `uid | error / unnatural / minor | the quoted problem | suggested fix`.
Don't list matters of style.

For generated questions, also check that exactly one option is right, that the wrong ones are
really wrong in that sentence, and that the prompt doesn't give the answer away.

## 3. Report, then fix what the user approves

Give the count per severity, the patterns, and the worst findings with uids. If the user already
asked for the fixes, go on. If a problem shows up in every batch, search all the data for it
rather than fixing only the rows that were flagged.

## 4. Patch

- **Check each finding again before applying it**; reviewers are sometimes wrong. List what you
  skipped and why.
- Write `scripts/batches/<topic>-<yyyy-mm>.json`: `{ "<uid>": { "<field>": <complete new value> } }`.
  Give `examples` as the full list. Change only what is wrong, and keep the field's style and length.
- New sentences: everyday situations, generic names (田中, スミス, 先生, 友達), vocabulary and kanji
  within the level, written in our own words.
- `npx tsx scripts/apply-content-patch.ts <file> --dry-run`, read every old → new line, then run it
  without `--dry-run`. It rejects changes to uid, level, lesson and tags, and fields the row lacks.
- Generated questions are not rows: fix the generator or its source rows, then sample again.

Anything the patch can't do gets its own script in `scripts/`:
- **New grammar points**: `add-grammar-items.ts`. It appends to the end of a lesson, so uids don't shift.
- **A word listed twice in one lesson**: `merge-duplicate-vocab.ts`. It changes at most two uids and
  prints them; move those as the next point says. Add the lost spelling to `SAME_WORD_SPELLINGS` in `services/search/aliases.ts`, so
  search still finds it and the content scripts don't add it back.
- **Moved or removed rows** change uids. Paid AI results and review progress are keyed by uid, so
  the same PR moves both: `store/aiCacheMigration.ts` (and the version in `useAiStore.ts`) and
  `services/progress/movedUids.ts`, which also covers backup files. Test each with data saved
  before the change.

## 5. Finish

1. `npm run check`, and read the data diff: only the rows you meant to change. If a spelling changed,
   add the old one to `OKURIGANA_PAIRS` in `services/search/aliases.ts`, unless it is another word
   too (上る is also のぼる). A test that expects the old spelling may need updating: first check that
   search didn't get worse.
2. Update the backlog: delete what is done, add what is left. List rows that still need a native
   speaker. This review does not replace one, so never call the content native-checked.
3. In the PR, give rows read, findings by severity, rows changed, findings skipped, and the few
   edits most worth a human look.
