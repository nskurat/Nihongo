---
name: qa
description: Run the pre-merge QA of a feature in this JLPT study portal — review by the Japanese teacher and the UX designer, reconcile and fix, then a final sceptical QA round on the real build, ending in a merge verdict. Use when asked to QA, test, try to break or double-check a feature, branch or PR, or to have the experts review it before merging. To check many content rows for mistakes, use content-review.
---

# QA before merging

Finds what the automated checks can't: wrong Japanese, confusing screens, and states nobody
tried. It never merges; the owner decides.

## 1. Scope

- Read `AGENTS.md`, the PR, its spec if there is one, and `git diff origin/main...HEAD`.
- Start from a PR whose CI is green. `npm run check` and `e2e/` already cover cold links, sideways
  scroll, contrast, axe and the main flows, so don't repeat those by hand.
- Pick the rounds that fit. Anything a learner reads or answers gets the teacher; anything they see
  or press gets UX; every change gets the final round. A small fix may need only the final round.
- If the user asked only for a final check, do only that round.

## 2. Expert reviews: findings only, no edits

Follow `japanese-teacher` and `ux-designer`, one at a time. Use subagents only if the user agreed
to them (approving a spec does, see `delivery`); then the two can run side by side, and each brief must stand on its own (see "Briefing a
subagent").

- **Teacher:** generate a few hundred real questions, cards or rows from the real data, with a fixed
  seed, into the scratchpad. Read all of it. Look for a wrong option that is also right, a prompt
  that gives the answer away, a word asked twice in another spelling, and levels clashing. Then
  search all the data for each fault found.
- **UX:** look at the built app at 320, 390, 768 and 1280 px: every state, keyboard only, what a
  screen reader would hear, slow and failed loads, Back, 200% zoom.

Each finding has a severity (**must fix before merge / should fix / later**), evidence (uid or
screen size and screenshot), why it matters to the learner, and a concrete fix. Keep what this
change caused apart from what was already there.

## 3. Reconcile and fix

1. Check each finding yourself before acting; reviewers are sometimes wrong. Note what you reject
   and why.
2. Where the reviews disagree, the teacher decides what is correct Japanese and UX decides how it
   is shown. Ask the user only when it changes what the feature does.
3. Fix the must-fixes, and the should-fixes that are small. Give each fix a test where one can hold it.
4. Old problems and "later" items go to `docs/backlog.md`, not into this PR.
5. Run `npm run check`, then `npx playwright test` (it tests `dist/`, which is stale if the check
   failed). Commit and push.

## 4. Final round

Be sceptical: try to break it, and report only what you observed.

- Check every fix from step 3 on the real build, one by one.
- **Addresses:** each URL form, garbage, mixed case, first and last lesson, cold link, reload, Back
  and Forward.
- **Input:** fast repeated taps, number keys and Enter, toggling on a slow network, a failed download.
- **Saved data:** review progress from the previous version, and from another level, is still right.
  Losing or misplacing it is always a must-fix.
- **Around it:** lessons, flashcards, quizzes, Review, search and header navigation still work.
- Chromium for everything, WebKit for the main path. WebKit is not iPhone Safari; say so.

If a must-fix turns up, fix it, then repeat step 3's checks and the cases that touch it.

## Working safely

- Serve the build yourself: `npx vite preview --port <free> --strictPort`, then confirm the page is
  this app. Other projects use ports on this machine, 4199 among them, and Playwright uses 4179.
  Stop only the server you started, by its PID.
- Rebuilding changes what is being tested: never during a round.
- Playwright scripts must sit in the repo to find the package. Name them `*.tmp.mjs`, save
  screenshots in the scratchpad and look at them. A temporary Vitest file works for logic over real
  data; its console output is hidden, so write results to a file. Run both from the repo root.
- Delete your temporary files and confirm `git status` is clean.
- Never call an AI provider. Mock it or use saved results.

### Briefing a subagent

Give the worktree path, branch and PR, the skill file to follow, what the feature does, the address
of the running build, where the evidence is, and the severity and verdict format. Say it is
read-only: no edits to tracked files, commits, branch switches, stashes, rebuilds or other agents.
For the final round, list each fix to verify.

## 5. Report

- **Verdict:** merge, merge after the must-fixes, or don't merge.
- What was found and fixed, what was rejected and why, and what went to the backlog.
- What was not tested. Always name these when they apply: a real phone, a real screen reader, a
  native speaker.
- Update the PR description to match, and wait for the owner's word to merge.
