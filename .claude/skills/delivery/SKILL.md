---
name: delivery
description: How a feature or multi-file change gets built in this repo — spec and plan by the strongest model, owner approval, closed tasks built by Sonnet and Haiku, then review, QA and PR. Use at the start of any feature or change to more than about three files, when turning an approved spec into tasks, or when choosing a model or subagent for a piece of work.
---

# Delivery: decide once, build cheaply

The strongest model (Opus, "you" below) decides everything once, in writing. Sonnet and Haiku type it in and run the
checks. Two failures to avoid: a cheaper model guessing at an open question, and a "pass" from a
check that could not have seen the problem. Adapted from the owner's geoguessr-trainer repo.

## Which path

- **Light:** one to three files, a copy or data fix, a doc. Do it yourself: no spec, no subagents.
- **Full:** anything a learner will notice, a new data field, or more than about three files.
- **Content** (many rows of Japanese): the `content-review` skill. Judging Japanese is never handed down.

| # | Stage | Who | Result |
|---|---|---|---|
| 1 | Spec | Opus, with `product-manager`, `japanese-teacher`, `ux-designer` as needed | `docs/<feature>-spec.md`, committed |
| 2 | Approval | **the owner** | answers written into the spec, with the date |
| 3 | Plan | Opus | `.cache/plans/<feature>.md`, never committed |
| 4 | Build | Sonnet, Haiku | code and tests, no commits |
| 5 | Review | Opus | reads the diff, fixes or sends back |
| 6 | QA | `qa` skill; Sonnet may run its checklist | findings, fixed or in the backlog |
| 7 | PR | Opus | `npm run check`, `npx playwright test`, PR; merging waits for the owner's word |

Approving the spec covers stages 3 to 7 up to the open PR, subagents on cheaper models included.
If the build turns up something that changes a decision, go back to the owner.

## 1. Spec: every decision, no tasks

One or two pages: status line; why; what the learner sees; decisions, each with what was rejected;
rules a later change must keep; "Done when" as input and result; open questions for the owner.

- **Measure before deciding.** Count over the real data and read a sample of rows. (Showing `summary` after
  a wrong answer looked right until the rows showed that at N3 it repeats the meaning.)
- **Try the uncertain part** in the real app at 390 and 320 px before specifying it.
- An open question left in the spec becomes a cheaper model's guess.

## 3. Plan: closed tasks

Exact facts only; decisions stay in the spec and the plan points at them. It holds:

- **Contracts:** types, function signatures, file names, the exact interface text, class names.
- **Patterns to copy,** as `file:line`.
- **Pitfalls,** each with its fix (see below).
- **Tasks,** each one readable on its own:

```markdown
### T1 · <what to do> — sonnet | haiku · after: – · parallel with: –
Read: <2 to 5 files or line ranges, nothing else>
Change: <the only files it may touch>
Do: <numbered steps, with names from Contracts>
Tests: <input → expected result, and the file they go in>
Done when: <commands that prove it>
Do not: <what to leave alone; no new dependencies, no refactoring, no formatter>
```

| Model | Give it | Never |
|---|---|---|
| **Haiku** | mechanical edits with exact old and new text, renames, doc lines, running checks, taking screenshots | anything needing judgement or a name nobody gave it |
| **Sonnet** | a service with its tests, a component with its tests, a script, wiring, a QA checklist | open design questions, Japanese content |
| **Opus** | spec, plan, Japanese (meanings, examples, which answers are right), saved-progress formats, review | typing in what the plan already settles |

- Give the test cases yourself. Cheaper models write good code against fixed tests and weak tests
  against vague goals.
- Logic first, then screens, then docs. Tasks that share a file run one after the other.
- **Don't cut too fine.** Starting a subagent cost about 90,000 tokens in geoguessr-trainer, so a task must be worth
  more than that. Two or three tasks is normal; a few lines you already have in view, do yourself.

## 4. Build: handing a task over

Use the Agent tool with `model: "sonnet"` or `"haiku"`. The prompt is one task plus this header:

- the worktree path; read `AGENTS.md` first;
- the contracts, the pitfalls and the spec lines it needs, copied in;
- no commits, branch switches, stashes, builds of another worktree, or other agents; never call an AI provider; never edit `src/data`;
- report the files changed, every deviation from the task, and the output of the "Done when" commands.

If it fails, send the error back once. If it fails again, take the task back or rewrite it: the plan
was wrong, not the model.

## 5. Review

- Read the diff, not the report. Run the checks again yourself.
- Look at the worst-case screenshots: longest text, 320 px, large text.
- Ask of each check what it cannot see. A search that finds nothing proves nothing until it has
  found a known case.
- The spec must describe what was built. Update it, set its status to built, and keep the plan out of the diff.
- In the PR, say which model built what, how many tokens each subagent used and what had to be redone. That tells us if
  this is worth it.
- A mistake that could happen again goes into a skill.

## Pitfalls in this repo

- `npx playwright test` tests `dist/`. Run `npm run check` first, and never two builds or test runs at once.
- Port 4199 belongs to another project. Stop only what you started.
- Quiz questions are random: seed them in unit tests (`services/quiz/__tests__/seeded.ts`); in `e2e/`, never assume which option is right.
- After an answer the quiz ignores taps for 350 ms: use `tapGuardOver` before clicking.
- Buttons have `transition-all`, so measure a size only after turning that off.
- Safari's engine rounds the edge of a scrolling strip to a whole pixel: leave 1 px after the last item.
- A sticky bar taller than the screen can't be scrolled to its top: give its long part its own scroll.
- The initial load has a size limit. Import quiz code only from quiz pages.
