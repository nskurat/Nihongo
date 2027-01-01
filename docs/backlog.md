# Backlog

The one tracker. Delete an item when it is done; git history is the record. Add anything
out of scope you notice as a short entry: what, where, why.

## Next: flashcards and quizzes

Approved spec: `docs/flashcards-quizzes-spec.md`. Built: vocabulary and kanji flashcards,
`/review` for everything due, progress backup, and
vocabulary (with verb and adjective forms at N5 and N4), kanji and N3–N1 grammar quizzes,
each on one lesson, every lesson up to it, the whole level, or several levels.
Ideas for later: a mix of the earlier levels in full and this level up to the lesson; forms at N3 and up; those listed at the end of the spec's "Pull requests".

## Later: Beyond JLPT

Topics that cut across sentence patterns, so no N level holds them. Shape: a separate area of
short topic guides, not an "N0" level; each guide links to the grammar points it builds on and
opens from any level. Write the spec first. In order:
1. **Casual spoken Japanese**: ちゃう/とく contractions, dropped particles, ぞ/ぜ/さ, fillers,
   相づち. Only a few contractions are covered now. Needs a native speaker's review.
2. **は vs が in depth**: spread over N5 points, no overview. Useful from N4. Needs a native
   speaker's review.
3. **Keigo in real situations** (email, phone, customer service): N4 lessons 24–25 teach the
   forms, not which one to choose.
4. **Onomatopoeia**: words are in vocab; no lesson on the sound patterns.
5. **Written style** (である, essays, headlines): only notes inside N3–N1 points. For N2 and up.
6. **Pitch accent**: blocked on accent data with a compatible licence and reliable audio; the
   browser voice is not dependable enough.
7. **Dialects, classical Japanese**: niche.

## Accessibility

- Contrast: `text-slate-400` helper text on white (≈2.6:1) in `GeneratorPanel.tsx` and the
  `SectionLayout.tsx` subtitle; `text-indigo-200` on `bg-indigo-600` (4.32:1); idle lesson counts
  (4.34:1); white on `bg-emerald-600` for the active vocab lesson (3.65:1); grammar's
  `bg-slate-200/60` labels (4.12:1). A palette call. When a page passes, remove its
  `skip: 'contrast'` in `e2e/pages.spec.ts`.
- Manual pass never run: keyboard-only walk, screen-reader spot check (landmarks, dialog
  titles, tab announcements), 200% zoom and 320 px, reduced motion.

## Search

- `/search` scrolls sideways on phones (58 px at 390 px, 127 px at 320 px): the `sr-only` spans in
  the filter chips are positioned outside their scrolling strip (`SearchFilters.tsx`); `relative`
  on the strip should hold them. Then remove `skip: 'sideways scroll'` in `e2e/pages.spec.ts`.
- Radical filter for kanji.
- Respellings 斯う/然る (old kanji for こう/しかる) as search aliases.

## Content

Data in `src/data/*.json` is generated: fix through `scripts/`, never by hand.
- **Gloss style**: about 270 core N5 rows and 19 N4 rows use word-list glosses ("climb [a
  mountain]", "[exports] increase"; N4 core rows capitalised). Rephrase by script, no uid changes.
- **`pos` gaps**: 127 rows blank on purpose (`scripts/fill-vocab-pos.ts` lists them); 無事 is
  `noun` (な-adjective would teach 無事に better).
- **`suru` marks** (`scripts/mark-suru-words.ts`): the exceptions in `scripts/lib/suruWords.ts`
  need a native speaker's check.
- **Found by the teacher's review of mixed quizzes** (by script; no native check):
  - Wrong: 明い should be 明るい (n5-vocab-10-39); 辞典 is "dictionary", not "encyclopedia"
    (n4-vocab-12-8); 反る "to warp" is read そる (n2-vocab-8-7).
  - 妨 needs "hinder" in its gloss, or 障 "hinder" counts as wrong (n1-kanji-14-10).
  - Rare readings asked as the only answer: 眼鏡 がんきょう (n1-kanji-14-25, n1-kanji-15-6),
    火傷 かしょう and 傷 しょう (n1-kanji-4-23), 盛る さかる (n1-kanji-3-21), 街 がい (n1-kanji-5-7).
  - Glosses: 自覚 "self-awareness" (n1-vocab-26-45), ふと "suddenly, by chance" (n3-vocab-19-35),
    からめる without "become a contender" (n3-vocab-21-43), 乾 ほし is usually 干し (n1-vocab-29-73).
  - 円い and 丸い are the same word twice in N5 (n5-vocab-10-15, n5-vocab-10-32).
- **Quiz options that give the answer away**: a bracket in both prompt and option (宛[友人〜],
  n3-vocab-10-72); a reading cut from a word with kana after it (だいす for 大人, n5-kanji-3-6).
- **Owner's local runs** (downloads the sandbox can't reach; run all checks before and after):
  - JMdict refresh: add `--simplified` to `fetch-jmdict-pos.ts` (jmdict-simplified release),
    then `fill-vocab-pos.ts --relabel`, which must never touch the 571 hand-labelled N5/N4 rows
    (their uids as of commit `57bcfd6`).
  - Vocab examples from Tatoeba (CC BY 2.0 FR), N5–N3 only (2,329 rows empty): one sentence per
    row, indexed to the row's JMdict sense, length cap 25/30/35, kanji within level, else leave
    blank. A teacher checks 60 picks before writing. Ships only with a per-sentence "Tatoeba"
    link, and with Tatoeba added to the sources dialog (`utils/sources.ts`).

## AI

- Live "Refresh models" in AI settings (the catalog changes only via `npm run update:models`);
  maybe a weekly Action that opens a PR.
- Check generated kanji against the level lists in code; component data for rare N2/N1
  mnemonics; furigana on AI example sentences.

## Reading Practice

"Your passage is ready" notice across levels; per-level history; story id in the URL;
per-level furigana/English toggles; filter the library by in-progress.

## UI

- Audio (`SpeakButton`) covers vocab, kanji compounds and grammar examples; not yet Reading
  Practice or search results. Words are spoken from kana, so pitch accent may be off.

## Dependencies

Updated 2026-12-12 (vitest 5, jsdom 31, jest-dom 8, TypeScript 6.0; 0 audit findings). Held back:
- React 19.3 adds ~8.5 KB gzipped; stays on `~19.2`. It fits the 200 KB budget again since Reading
  Practice and AI settings load on demand (185 KB), but the quizzes need part of that room first.
- TypeScript 7: typescript-eslint supports TypeScript below 6.1 only; update when it does.
- `@types/node` stays on 22 to match the Node 22 runtime (CI and `engines`).
- npm 10 (Node 22) fails on a fresh resolve (`edgesOut` error in vitest's peer set); `npm ci`
  works. Resolve dependency changes with `npx npm@11 install`.

## Parked

- Search performance: first search ~0.9 s p75 on desktop (cold worker indexing); keystroke to
  results ~160–200 ms p95 at CPU×4.
- "Did you mean…?" for queries with no or weak matches (needs `didYouMean` in the response).

## Settled decisions

- N5–N3 follow this app's own lesson order; grammar and examples are written in our own words.
  Textbook text is never a source. N2/N1 come from online sources.
- Lesson ranges live in `utils/levels.ts`. Uids are `{level}-{section}-{lesson}-{n}`.
- Any change that moves uids ships an AI-cache migration in `store/aiCacheMigration.ts` (bump
  the store version) so paid results follow their item.
  Review progress (`services/progress/`) is keyed by the same uids and must move with them.
- Kanji files keep some higher-list kanji where the lesson vocab uses them; moving them would
  renumber studied lessons. A list word taught at a lower level is not repeated higher up.
- Content is reached only through `contentRepository` (except `utils/tags.ts`). Dialogs use
  `Modal`; sections render through `SectionLayout`. Base path from `import.meta.env.BASE_URL`.
- Tests never reach the network; AI is mocked at `executeAiPrompt`. axe gates every page and
  dialog; bundle budget in `scripts/lib/bundleBudget.ts`.

## Content validation warnings

_Auto-generated by `npm run validate:data` — do not edit this section by hand._

<!-- validate-content:start -->
_None._
<!-- validate-content:end -->
