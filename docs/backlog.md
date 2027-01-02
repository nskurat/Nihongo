# Backlog

The one tracker. Delete an item when it is done; git history is the record. Add anything
out of scope you notice as a short entry: what, where, why.

## Next: flashcards and quizzes

Approved spec: `docs/flashcards-quizzes-spec.md`. Built: vocabulary and kanji flashcards,
`/review` for everything due, progress backup, and
vocabulary (with verb and adjective forms at N5 and N4), kanji and grammar quizzes,
each on one lesson, every lesson up to it, the whole level, or several levels.
Ideas for later: a mix of the earlier levels in full and this level up to the lesson; forms at N3 and up; those listed at the end of the spec's "Pull requests".

- **Say why after a wrong grammar answer** (the user's idea). Today the quiz shows the right pattern and
  its meaning, not the rule. Every grammar point already has a one-line `summary`: show it on a wrong
  answer, with a link to the point in its lesson. No data work; keep the bar short on phones. It explains
  the right answer only; why the chosen option is wrong would need text written for each option.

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

- Long vowels typed in romaji: "koohii", "takushii" and "tookyoo" find nothing (`romaji.ts` chooses not to guess).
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
- **Readings of kanji example words**: only those that also have a vocabulary row were compared
  (2027-01), so a rare reading of any other word could remain. Needs a native speaker's check.
- **Quiz points without a question**: N2 (12) 7-1, 7-4, 8-1, 9-1, 10-1, 10-2, 10-3, 13-2, 16-4, 24-1, 25-2, 26-2;
  N1 (16) 2-2, 8-4, 10-3, 11-1, 15-1, 16-3, 17-3, 17-4, 22-4, 27-1, 30-1 to 30-4, 31-1, 31-4. The example
  inflects the pattern or the title has two halves. Write each into `scripts/batches/grammar-quiz/`.
- **Word-list rows with another word's meaning**: 23 found and fixed in a sample (2027-01), so more are likely
  among the N3–N1 rows not read. Rare rows to remove or mark (removal moves uids, so the owner decides), all
  n1-vocab: 2-25, 3-2, 4-5, 5-26, 5-44, 8-37, 8-68, 9-28, 9-65, 10-5, 11-55, 12-62, 14-1, 20-16, 20-66, 23-19,
  23-27, 26-14, 26-30, 28-32, 28-42, 29-13, 29-52, 29-72, 30-7, 30-25, 30-74, 31-32, 31-60, 32-7, 32-20; and n2-vocab-20-5.
- **Missing common words**: N3 件, つい, 昨年, 専門家, 弁護士, 保育園, 宝物, 参加者, 偽物, 充電, 携帯電話, 割り勘, 会費.
  N2 残業, 履歴書, 更新, 解消, 最新, 最適, うなずく, 脅かす, 専念, 総額, 対照的, 抽象的, 追求, 返却, 求人, 粘り強い,
  影響力, 欠かす. N1, about 110, first 懸念, 支援, 支障, 顕著, 連携, 隣接, 倫理, 浸透, 遂行, 却下, 潜在, 摂取, 阻害, 断念,
  譲渡, 遮断, 撤回, 敗北, 膨張, 委ねる, 陥る, 拒む, 育む, 償う, 偽る, 培う, 欠如, 顧客, 画期的, 判明, 抜粋, 負荷, 稼働, 和解,
  速やか, 辞任, 引き継ぐ, 違和感, 縁起. Add with `scripts/add-missing-words.ts` (it only appends).
- **Kanji without a row though vocabulary uses them**: 坊, 可, 丈, 頃, 誰, 鍋, 匂, 里. N3 kanji glosses carry rare senses
  (about 1 row in 6): a pass over the column.
- **Missing grammar**: N3 〜てたまらない, 〜に決まっている, 〜ことはない, 〜ことだ (advice), 〜ものだ／ものではない,
  〜からといって, 〜としても, 〜もの／〜んだもの, 〜に代わって, 〜ところに／へ／を, 〜させてもらう, 〜ますように.
  N2 〜ないわけにはいかない, 〜だけましだ, 〜てはならない, 〜につけ, 〜と同時に, 〜というのに, 〜ねばならない, 〜も同然,
  〜てみせる, 〜なくはない, 〜ところをみると. N1 〜といわず〜といわず, 〜てまで, 〜とて, 〜を押して, 〜に忍びない,
  〜てかなわない, ひとり〜だけでなく, 〜なりとも.
- **N2/N1 grammar explanations** are right but thin: one line separating near-synonyms would help most
  (や否や／なり／が早いか; あげく／末に; からには／以上). Their `details` repeat the examples shown below them.
- **The same word taught twice**: 94 groups share word and reading, mostly across levels, so one word gets two cards
  and two review schedules. Merging moves uids. First make a move to another level carry its progress:
  `moveProgress` renames only inside the level it reads (`ProgressStore.ts`).
- **Stored but not shown**: `romaji` (571 rows), example sentences on 97 N3 kanji, compounds past the third (439 kanji).
  438 N1 kanji have no compounds; 151 N4 radicals have no name.
- **Lesson facts kept in code twice**: which lesson teaches which verb form, in `services/ai/prompts.ts` and
  `services/quiz/formQuestions.ts`. One table, with a test against the lesson titles.
- **Owner's local runs** (downloads the sandbox can't reach; run all checks before and after):
  - JMdict refresh: add `--simplified` to `fetch-jmdict-pos.ts` (jmdict-simplified release),
    then `fill-vocab-pos.ts --relabel`, which must never touch the 571 hand-labelled N5/N4 rows
    (their uids as of commit `57bcfd6`).
  - Vocab examples from Tatoeba (CC BY 2.0 FR), N5–N3 only (2,329 rows empty): one sentence per
    row, indexed to the row's JMdict sense, length cap 25/30/35, kanji within level, else leave
    blank. A teacher checks 60 picks before writing. Ships only with a per-sentence "Tatoeba"
    link, and with Tatoeba added to the sources dialog (`utils/sources.ts`).

## AI

- Never tested with a real key since the 2027-01 fixes: Gemini's replies were simulated, OpenAI's and Anthropic's not at all.
- Notes cut off before those fixes stay saved; vocabulary and kanji notes have no "Regenerate".
- Live "Refresh models" in AI settings (the catalog changes only via `npm run update:models`);
  maybe a weekly Action that opens a PR.
- Check generated kanji against the level lists in code; component data for rare N2/N1
  mnemonics; furigana on AI example sentences.

## Reading Practice

"Your passage is ready" notice across levels; per-level history; story id in the URL;
per-level furigana/English toggles; filter the library by in-progress.

## UI

- Needs the owner's yes: remember the last lesson of each level (adds saved data); drop Deep Dive, which mostly
  repeats the card; a bottom tab bar on phones.
- At 320 px with five levels chosen, the quiz's Start bar takes about a third of the screen.
- "Try again" after a page's code failed to download never works, "Reload page" does (`ErrorBoundary.tsx`); when the
  AI settings code fails, the error shows below the footer, and when the backup dialog's does, it replaces Review (`App.tsx`, `ReviewPage.tsx`).
- Damaged saved values (only ever made by hand): an unknown level in `lastLesson`, or broken AI cache entries, crash pages.
  Progress of a word that no longer exists keeps "Review 1" in the header (`useDueCount.ts`).
- Palette: indigo gradients on the header, dialogs and banners; changing them is a decision for the whole app.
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
  Review progress is keyed by the same uids: add the move to `services/progress/movedUids.ts`.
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
