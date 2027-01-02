# Flashcards and quizzes: spec

Status: approved 2026-12-31. What is left to build is in `docs/backlog.md`. Counts were measured on the data at `afb6797`.

## Problem and goals

The portal explains Japanese well but gives no way to practise it or to see what has been
forgotten. The only quiz is in Reading Practice, which needs an AI key.

Goals:
- Learn a lesson's words by recalling them, in sessions of about five minutes on a phone.
- Be told what to review today, across lessons and levels.
- Check yourself with quizzes that need no AI key and cost nothing.

Not goals: accounts or sync, streaks and points, reminders, handwriting, typed answers,
custom decks, AI-written questions.

## Learner tasks

1. "I just read N5 Lesson 3. Help me memorise its words."
2. "I have five minutes. What should I review?"
3. "I already know half of these. Let me skip them."
4. "Do I really know this lesson?"
5. "I changed phones. Keep my progress."

## Decisions

| Question | Recommendation | Why |
|---|---|---|
| SM-2 or FSRS | **FSRS-6 with its published default weights**, no personal tuning | Handles late reviews properly, which matters for people who skip a week. The formulas are public (MIT); we port the few we need into a pure `srs.ts` and test against values from the reference version. |
| Does a session survive refresh | **Grades do, the session does not** | Every grade is saved at once, so reopening a deck continues with the cards that are left. A refreshed quiz starts again; it is 10 questions unless more are chosen on `/quiz`. |
| One record per uid or several | **One per uid** | One schedule per word is easy to understand. The key can later take a suffix (`uid:recall`) without a migration. |
| AI or content-only | **Content only** | Free, instant, works without a key. Reading Practice keeps its own AI quiz, so the backlog's "AI reading" question producer is dropped. |
| Do quizzes change the schedule | **Only wrong answers, and only for items already in review**: they become due today | One in four guesses is right by luck, so a correct answer must not postpone a review. Missed items never studied join Review only when the learner presses "Add to Review" on the result; they start as if marked "Again". |
| Grade buttons | **Two: "Again" and "Got it"**, plus "I know this" on new cards | Four buttons slow people down and are used inconsistently. FSRS works with two. |
| New cards per session | **10**, then "10 more" | N3 lessons have 77 to 196 words; a whole lesson at once would be unusable. |

## Screens

**Entry.** A "Study" button in the lesson banner next to the word count (`SectionLayout`).
Later, a "Quiz" button beside it and a "Review" link in the header.
Also a "Quiz" link in the header and on the landing page: `/quiz` sets up a quiz on any sections, levels
and lesson ranges, and `/quiz/run` asks only about those, shared evenly between sections, then levels: 10, 20 or 30 questions.
The result of any quiz offers to ask the missed questions again, with their options in a new order.

**Flashcard**, `/:level/flashcards/:deck`, where the deck is `vocab-3` or `kanji-3`:

```
Phone, front                     Phone, back
+----------------------------+   +----------------------------+
| < Lesson 3          4 / 12 |   | < Lesson 3          4 / 12 |
|                            |   |  たべます             (audio)|
|                            |   |  食べます                    |
|          食べます            |   |  to eat                    |
|                            |   |  Verb · Group II           |
|                            |   |  Dictionary form: 食べる     |
|                            |   |  Example + translation     |
|                            |   |                      Undo  |
| [      Show answer       ] |   | [  Again  ] [   Got it   ] |
+----------------------------+   +----------------------------+
```

- The front shows only the word. Audio is on the back, because it gives away the reading;
  kana-only words have it on the front too.
- "Again" brings the card back later in the same session, until it is "Got it".
- "Undo" reverses the last grade.
- 88 rows share their spelling with another word in their level (止める is とめる or やめる).
  Their front adds the example sentence, or a note that another word is written the same way.
- The buttons stay at the bottom of the screen, within thumb reach, at least 44 px high. The
  site header, 221 px tall on a phone, is hidden there as it already is on search.
- On desktop, the same card, centred at a readable width. Space shows the answer, 1 and 2 grade.
- "Hide English" hides only the example's translation; the meaning is the answer, so it shows.

**End of session.** Cards done, how many come back tomorrow, "10 more new words" when there
are any, and "Back to Lesson 3".

**Review**, `/review`: everything due today at any level, in one session. It replaces the
suggested "Today" page and the backlog's per-level `due` deck, so a learner moving from N5 to N4
has one place to go. It loads only the levels that have due cards.

**Quiz**, `/:level/quiz/:mode`, e.g. `vocab-3`: 10 questions, one at a time, four options. After
an answer: right or wrong in words and an icon, the correct answer, and "Next". The result page
lists the missed items with links to their cards. Before the first answer and after the result,
the learner can switch to every lesson up to this one (`?lessons=to-here`) or the whole level
(`?lessons=level`), or to several whole levels (`?levels=n5-n4`). A mix takes about as many questions
from each level, and a question's wrong options come from its own level, but never one that
another level in the mix would make right.

**Other states:** loading; content failed to load (reload button); nothing due, with the next
due date; unknown deck, which redirects to the level's vocabulary; progress cannot be saved, with
a visible warning.

## Data and storage

```ts
interface CardProgress {
  due: number;        // local day number; the day starts at 04:00
  last: number;       // day of the last review
  stability: number;  // FSRS: days until recall falls to 90%
  difficulty: number; // FSRS: 1 to 10
  reps: number;
  lapses: number;
}
```

- `services/progress/ProgressStore.ts`: abstract class, localStorage version, `progressRepository`
  and a swap function, like `readingStorage.ts`. Methods: `getLevel`, `recordReview`,
  `restore` (undo), `exportAll`, `importAll`. "Due" and statistics are pure functions on top.
- One key per level, `nihongo_progress_n5`, holding `{ version, cards }`. Each write re-reads the
  key first, so two open tabs do not wipe each other's reviews.
- Size: about 1.2 MB if every one of the 12,092 items were studied; localStorage holds about 5 MB.
- **When uids move**, progress must move too. The maps in `aiCacheMigration.ts` serve both, and
  the settled decision in the backlog is extended to say so.
- **Safari** can delete a site's stored data after seven days of browser use without a visit. That
  is why backup comes third, before more card types.

## Scheduling

- Target: 90% recall. A new word marked "Got it" returns in about 2 days; "I know this", in
  about 8. Intervals are whole days, at least 1 and at most 365.
- Only the first grade of a day changes the memory estimate. Repeats in the same session are
  practice.
- Order: due cards first, longest overdue first, then new cards in lesson order.

## Question types

One `Question` type (prompt, four options, correct index, uid), pure producers, one `QuizRunner`.
The random source is passed in, so tests are repeatable.

| Type | Applies to | Coverage |
|---|---|---|
| Word to meaning, meaning to word | every word class | 9,189 words |
| Reading of a word | words with kanji | 7,762 words |
| Kanji to meaning | all kanji | 2,214 |
| Reading of a kanji in a compound | kanji with a complete compound | 1,772 |
| Fill in the grammar pattern | N3 to N1 points whose pattern appears word for word in an example | 312 of 391 |
| Fill in the gap, hand-written | N5 and N4 points: one or two examples each, with wrong options chosen by hand, because a generated one is often right too (は and が). Also N3 to N1 points that a generated question can't reach or got wrong. Edit `scripts/batches/grammar-quiz/`, then run `add-grammar-quiz.ts` | 297 of 298, and 51 of 391 |
| Choose the verb form (て, た, ない, dictionary) | verbs with one clear group | about 1,730 |
| Choose the adjective form (くない, かった) | い-adjectives | about 250 |

- Particles, prefixes, suffixes, expressions and patterns get meaning questions only.
- Wrong options come from the same level and word class. 450 words share their exact meaning with
  another word in their level, so options with the same or an overlapping meaning are excluded.
- Fill-in is the risky one: 〜わけだ and 〜はずだ can both fit one sentence. Options must differ in
  function tag, and 60 generated questions get a teacher review before release.
- Fill-in skips N5 and N4 at first: only 104 of 298 points match word for word, because titles
  there read like "N は どうですか".

## Accessibility

- After "Show answer", focus moves to the answer; after grading, to the next card. Quiz results
  are announced, and focus moves to "Next".
- Never colour alone. No card-flip animation. Japanese text has `lang="ja"`.
- Shortcuts work only while no other control has focus, and are listed on the page.
- axe cases: card front, card back, session end, nothing due, question, answered question, result.
- By hand: keyboard only, VoiceOver, 320 px width, 200% zoom.

## Bundle

Initial load is 196.5 KB of 200 KB. Both pages, the scheduler and storage are lazy-loaded. Only
the routes and buttons join the initial load: estimated under 1 KB in total, and each PR reports
the measured number. No new dependencies.

## Pull requests

Each one is useful on its own and passes every check.

1. **Vocabulary flashcards for a lesson**: `srs.ts`, progress storage, flashcard page, "Study"
   button. Also teaches the header the new route, which it would otherwise treat as Grammar.
2. **Review**: `/review` and the header link with the number due.
3. **Backup**: export and import a file. Import shows what it will change before replacing anything.
4. **Kanji flashcards**.
5. **Quiz runner with word meanings**, both directions.
6. **Reading questions**, and the kanji quiz.
7. **Grammar fill-in for N3 to N1**, after the teacher review.
8. **Verb and adjective forms**.

Later, if wanted: grammar flashcards, listening questions, progress shown on
lesson lists. Not planned: tap to reveal on lesson pages, since flashcards do that job.

## Acceptance criteria for PR 1

- Given N5 vocabulary Lesson 1 (42 words) never studied, when I press "Study", then I get 10 new
  cards in lesson order, starting with わたし.
- Given a card's front, then its reading, meaning and audio are absent if the word has kanji.
- Given I press "Again", then the card returns in this session, after other cards if any are left.
- Given I graded 4 of 10 cards and refresh, then those 4 grades are kept and are not asked again
  today, except the ones marked "Again".
- Given I press "Undo", then the previous card is back and its saved record is as it was before.
- Given a word marked "Got it" today, then it is not due tomorrow and is due by the third day.
- Given storage is full or blocked, then I can still study and I see that progress is not saved.
- Given `/n5/flashcards/vocab-99`, then I land on N5 vocabulary.
- Given a 390 px phone, then the grade buttons are visible without scrolling and nothing scrolls
  sideways.
- `srs.ts` matches reference FSRS values in tests; typecheck, lint, tests, data validation, build
  and bundle check pass; the axe cases pass.

## Risks

- **Lost progress.** Stored in one browser until backup ships in PR 3.
- **Wrong or ambiguous questions** cost trust more than missing ones. Producers skip an item when
  they cannot build four safe options.
- **A new FSRS version** changes the weights. Stored values stay readable, and `version` allows a
  migration.
