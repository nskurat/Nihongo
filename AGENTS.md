# AGENTS.md

Operational context for coding agents working in this repo. Keep this file lean —
it is loaded into every session. Open work and settled decisions live in `docs/backlog.md`.

## What this is

A static, client-only study portal for JLPT N5–N1: grammar (all levels),
vocabulary, kanji and AI-generated reading practice (all levels). React 19 + Vite +
Tailwind v4 + zustand + react-router. No backend. Deployed to GitHub Pages at
`https://nskurat.github.io/Nihongo/` by `.github/workflows/deploy.yml` on push to `main`.

## Commands

Run from the repo root (`Nihongo/`). There is no nested `package.json`.

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (root is `grammar-app/`) |
| `npm run build` | Builds into `dist/` |
| `npm test` | Vitest, run once: `node` project (`*.test.ts`) + `jsdom` project (`*.test.tsx`) |
| `npm run test:node` / `test:coverage` | Fast logic tests only / coverage report |
| `npm run test:e2e` | Builds, then Playwright smoke tests of `dist/` (first time: `npx playwright install chromium webkit`) |
| `npm run check` | Everything CI's `checks` job runs, in one go, in parallel where possible |
| `npm run land -- <PR>` | Merges a PR once CI passes, waits for the deploy, tidies up. `--keep` keeps the worktree. Only when the owner says to merge |
| `npm run typecheck` | `tsc --noEmit` — must stay clean |
| `npm run lint` | ESLint — must stay clean |
| `npm run validate:data` | Validates every content JSON file (zod, and the rules in `scripts/lib/contentRules.ts`); warnings auto-log to `docs/backlog.md` |
| `npm run check:bundle` | After `build`: fails if the initial load or any lazy chunk is over its gzipped budget |

## Layout

```
vite.config.js          Vite + vitest config (root: grammar-app)
e2e/                    Playwright smoke tests; `fixtures.ts` blocks other hosts and fails on console errors
grammar-app/
  index.html            Single entry point
  src/
    main.tsx            BrowserRouter mount
    App.tsx             Routes: / (landing page), /:level/:section/:lesson, /:level/flashcards/:deck, /:level/quiz/:deck, /quiz (set one up), /quiz/run, /review, /search
    features/           home | grammar | vocab | kanji | reading | search | flashcards | quiz — page + use*.ts each
    components/common/  Header, Modal (native <dialog>, use for every dialog), ErrorBoundary, MarkdownViewer, FuriganaText
    components/layout/  SectionLayout + sectionTheme: the shell grammar/vocab/kanji render through
    services/ai/        Provider registry, prompts, parsers, model catalog, AiError, artifact cache
    services/content/   ContentSource + StaticContentSource, lazy per-level chunks; the only
                        way components reach src/data (via contentRepository)
    services/search/    Global search: normalise/romaji/deinflect, index builder, ranking, worker
                        (index built by scripts/build-search-index.ts)
    services/speech/    Browser text-to-speech (Web Speech API): voice choice, display text → spoken text;
                        used through components/common/SpeakButton
    services/quiz/      Pure question producers: safe wrong options, random source passed in
    services/progress/  Review progress: srs.ts (FSRS scheduling), session.ts (what to study now),
                        ProgressStore (localStorage, one key per level),
                        backup.ts (export/import file)
    store/              zustand: useAppStore (UI prefs), useAiStore (AI artifacts + request status)
    data/{n5..n1}/      grammar|vocab|kanji.json, keyed by lesson number. A section shows wherever
                        its data file exists (utils/levels.ts)
    types/              japanese.ts (domain), ai.ts (AI + reading)
    utils/              levels.ts (lesson ranges), sections.ts (section registry), tags.ts (taxonomy)
    test/               Test setup (fetch blocked), renderWithRouter, fixtures, mockAi(), axeViolations()
```

## Conventions

- TypeScript strict; `tsc --noEmit` must pass before any commit. No new `any`.
- Function components, named exports for hooks, default export per component file.
- Tailwind utility classes inline. Custom CSS only in `src/index.css`.
- Pure logic (parsing, prompt building, scheduling, scoring) lives in `services/` or
  `utils/` as side-effect-free modules **with unit tests**. Components stay thin.
- State that belongs in the URL stays in the URL (level, section, lesson). zustand is
  for genuine cross-cutting UI state only.
- Accessibility is gated: a new page or dialog gets an `axeViolations()` case in
  `src/__tests__/a11y.test.tsx`; `e2e/` checks contrast; screen-reader checks are manual.
- The `smoke` job runs `test:e2e` on every PR: each page from a cold link under `/Nihongo/`,
  navigation, search, a flashcard session and a review, in Chromium at 390 px, 320 px and desktop and in
  WebKit at phone size (not real Safari). Rely on it instead of repeating those checks by hand.
  A new page adds a line to `PAGES` in `e2e/pages.spec.ts`.
- New external data or storage goes behind an adapter interface — see
  `services/ai/readingStorage.ts` and `services/content/ContentSource.ts` for the pattern.

## Pull requests

- Work on a branch, never on `main`. When the work is done and `npm run check` passes, commit,
  push and open the PR without asking. **Merge only when the owner says so**, with `npm run land`.
- Fetch before you start: work also lands from other machines and sessions.

## Constraints

- **Lessons are numbered independently per level**, always from 1, with different
  maxima: N5 = 1–25, N4 = 1–25, N3 = 1–24, N2 = 1–26, N1 = 1–32. Never assume a max. Source of truth:
  `utils/lessonRanges.ts` (`LESSON_RANGES`, read by the app through `utils/levels.ts` and by scripts). Text cross-references to another level's lesson name it, e.g. "N5 Lesson 23".
- **`src/data/*.json` is generated content.** Do not hand-edit rows to make code or
  tests pass. Schema changes go through `scripts/` migrations.
- **AI calls cost the user money.** Never invoke a provider from a test, a script, or
  to "verify" a change. Mock at the `executeAiPrompt` boundary.
- API keys live in the user's `localStorage` and go browser-to-provider. Do not add
  telemetry, proxies or key transmission of any kind without being asked.
- **Licences**: code is MIT (`LICENSE`); content and data are CC BY-SA 4.0
  (`LICENSE-content`). New external data needs a licence compatible with CC BY-SA, and its
  source credited in `scripts/sources/README.md`.
- The app is served from the `/Nihongo/` sub-path. Paths must never be hardcoded —
  derive from `import.meta.env.BASE_URL`.

## Where things are recorded

- Open work, known issues, deferred ideas and settled decisions: `docs/backlog.md` (the only tracker).
- Content scripts document themselves in their headers; vendored sources: `scripts/sources/README.md`.
- How a feature is built, and which model does what: the `delivery` skill. Specs are committed as `docs/*-spec.md`; plans stay in `.cache/plans/`, never committed.
- Skills in `.claude/skills/`: `japanese-teacher`, `product-manager` and `ux-designer` are roles for
  advice and design; `content-review` is the process for checking and correcting many rows; `qa` is
  the process for reviewing and testing a feature before it is merged.

## Next up

Flashcards and quizzes are built (spec: `docs/flashcards-quizzes-spec.md`); what is left is in
`docs/backlog.md`. Out-of-scope things you notice go in the backlog, not fixed in passing.
