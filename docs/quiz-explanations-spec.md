# Say why after a wrong grammar answer: spec

Status: **approved by the owner 2027-01-02**. Not built yet; the owner says when.

## Why

After a wrong grammar answer the quiz names the right pattern and its meaning. It doesn't say what the
rule is, or what the learner's own choice would have meant. That is the moment they want to know, and
today they have to finish the quiz and open the lesson to find out.

## What the learner sees

Only after a **wrong** answer to a **grammar** question, in the bar at the bottom:

```
| x Not quite                            (audio) |
| 〜に比べて                                       |
| compared with                                  |
|                                                |
| You chose にとって: for (someone)                |   when we know it, see decision 3
|                                                |
| Sets one thing beside another to show how      |   the point's explanation
| they differ. ...                               |
| [                   Next                     ] |
```

## Decisions

1. **The text is the point's `explanation`,** the same one the lesson shows. Measured on all 689 points:
   none is missing, half are under 143 characters, nine in ten under 215, the longest 374. So nothing
   has to be written and the data doesn't change.
   Rejected: the one-line `summary` (the first idea in the backlog). At N3 it mostly repeats the meaning
   that is already on the screen ("〜ふりをする = pretend to…").
   Rejected: asking the AI. It costs money, needs a key and can be wrong.
2. **Wrong answers only** (owner, 2027-01-02). A right answer keeps the short bar, so a good run stays fast.
   Rejected: always showing it. A lucky guess gets no explanation; that is the price.
3. **"You chose …" appears when the wrong option is itself a grammar point.** That is every generated
   question, which is most of N3, N2 and N1. It shows that point's meaning, remembered when the question is made.
   Hand-written questions (almost all of N5 and N4) don't get the line: their options are mostly particles
   and verb endings, and で or に has too many uses to look one up safely. Never guess it from the text.
   Leaving the line out at N5 and N4 in this version is the owner's decision (2027-01-02); step 2 below follows it.
4. **It sits in the bottom bar, above "Next".** Tried in the real quiz on 2027-01-02: under the options it is
   hidden behind the bar at 390 and 320 px. In the bar it is always seen; the bar grows from about 170 to
   260 px on a 390 x 664 screen for a typical text, and to 320 px for the longest. It covers some options,
   which is why the bar names the learner's choice.
5. **No link to the lesson during the quiz.** Leaving loses the answers. The result page already links
   every missed point.
6. **Plain text.** Two explanations contain `*emphasis*`; the asterisks are dropped. Rejected: the Markdown
   viewer, a library download for two words in italics.

## Rules to keep

- "Next" is always fully on screen, and every word of the explanation can be reached: at 320 px, at 130%
  text size, and at 200% zoom. A sticky bar taller than the screen can never be scrolled to its top, so the explanation
  gets its own scrolling area with a maximum height of 40% of the screen, reachable by keyboard.
- Focus still goes to "Next", so Enter keeps working. The explanation is tied to that button as its
  description, so a screen reader reads it once, and it stays out of the `status` message.
- Japanese inside the English text is not marked as Japanese, as in the lessons today.
- Asking missed questions again shows the same explanation, and "You chose" follows the new choice after
  the options are reordered.
- "Hide English" doesn't hide it, as it doesn't hide the rest of the quiz's feedback.
- Vocabulary, kanji and verb-form questions look exactly as they do now.

## Done when

| Case | Result |
|---|---|
| Generated N3 question, wrong option | pattern, meaning, "You chose X: its meaning", explanation |
| Hand-written N5 question, wrong option | pattern, meaning, explanation; no "You chose" |
| Any grammar question, right option | as today |
| Vocabulary question, wrong option | as today |
| Missed question asked again, a different wrong option | "You chose" names the new one |
| Explanation with `*who*` | shown as "who" |
| Every generated question of N3, N2 and N1, fixed seeds | each wrong option has a meaning; every question has an explanation |
| Longest explanation at 390 x 664 and 320 x 568; 130% text | "Next" fully in view, no sideways scroll, readable contrast, no axe violations |

## Step 2, after this version: why it doesn't fit, at N5 and N4

Approved by the owner 2027-01-02 as the next step, in a PR of its own. A beginner's mistake is usually the
particle or the form, not the meaning: 泊まって, 泊まり and 泊まる all mean "stay", but ことがあります needs 泊まった.
So these options need a line on **why it doesn't fit**, such as "を would make your mother the thing being made."

- About 1,000 wrong options in 334 questions, each line written by hand as Japanese teaching (`content-review`,
  `japanese-teacher`), never by a cheaper model or from a lookup.
- **Start with a small batch of N5 particle questions.** The owner looks at it and decides whether to go on.
- No native speaker checks it, so a line that is not certain is left out: the rule still shows.
- Where the lines are stored is decided in that step's own spec section, before any are written.

## Later, not planned

- The same "You chose" line for vocabulary and kanji.
