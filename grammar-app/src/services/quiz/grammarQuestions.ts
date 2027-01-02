import type { GrammarItem } from '../../types/japanese';
import type { LessonSpan } from '../../utils/decks';
import { MeaningKeys, meaningKeys, overlaps } from './meaning';
import { OPTIONS, pickOne, Question, QUESTIONS_PER_QUIZ, Random, shuffle } from './question';

/**
 * The quiz on a grammar lesson: which pattern fits the gap in one of the point's own examples. N5 and N4
 * points bring their own gaps and wrong options; for the others both are worked out here. Pure.
 */

export const GAP = '＿＿＿';

/** Tags on register or on everything: sharing one does not make two patterns alike. */
const NOT_A_FUNCTION = new Set(['formal-written', 'colloquial', 'keigo-polite', 'particle-usage']);

/**
 * Functions close enough that one sentence, even with its translation, may take either: "apparently"
 * is hearsay (んだって) or appearance (ように見える). Patterns that meet in a family are never set against each other.
 */
const FAMILIES = [
  ['hearsay', 'conjecture-inference', 'similarity-appearance', 'certainty-expectation', 'possibility', 'quotation', 'explanation'],
  ['manner-accordance', 'similarity-appearance', 'viewpoint-standpoint', 'definition-meaning'],
  ['time-relative', 'simultaneous-action', 'change-of-state', 'state-continuation', 'experience', 'preparation'],
  ['cause-reason', 'result-consequence', 'decision-outcome', 'purpose', 'explanation'],
  ['concession-contrast', 'negative-manner', 'comparison', 'alternative-choice'],
  ['obligation-necessity', 'prohibition', 'permission', 'advice-suggestion', 'volitional-intention', 'request', 'attempt'],
  ['degree-extent', 'excessive-degree', 'emphasis-limitation', 'emphasis-assertion', 'listing-examples'],
  ['potential', 'possibility', 'ease-difficulty', 'partial-negation'],
  ['completion', 'creation-completion', 'state-continuation', 'result-consequence'],
  ['frequency', 'habit-effort', 'state-continuation'],
  ['emotion-expression', 'spontaneous-perception', 'excessive-degree'],
];

interface Gap {
  /** The example with the pattern taken out. */
  sentence: string;
  en: string;
  /** The pattern as the example writes it. */
  text: string;
  /** It ends its sentence: 〜にほかならない, unlike 〜に比べて. */
  final: boolean;
}

interface Point extends MeaningKeys {
  item: GrammarItem;
  /** Its function tags; `near` adds every function in the same families. */
  functions: Set<string>;
  near: Set<string>;
  gaps: Gap[];
}

/**
 * The ways a title can appear in a sentence: "〜途中で／〜途中に" is either one, "〜最中（に）" 最中に or 最中.
 * A single character is left out, because it could match inside another word (末 in 週末).
 * A title with words on both sides of a 〜 (〜ば〜ほど) has no single gap, so it gives none.
 */
export function patternForms(title: string): string[] {
  const forms = title.split(/[／/]/).flatMap((part) => {
    const bare = part.trim().replace(/^[〜～~]+|[〜～~]+$/g, '').trim();
    const optional = /（([^）]*)）/;
    return optional.test(bare) ? [bare.replace(optional, '$1'), bare.replace(optional, '')] : [bare];
  });
  return [...new Set(forms)]
    .filter((f) => f.length > 1 && /^[ぁ-んァ-ヶー\u3400-\u9fff々]+$/.test(f))
    .sort((a, b) => b.length - a.length);
}

function findGaps(item: GrammarItem): Gap[] {
  const forms = patternForms(item.title);
  return (item.examples ?? []).flatMap(({ jp, en }) => {
    const text = forms.find((f) => jp.includes(f));
    if (!text || !en || jp.split(text).length !== 2) return [];
    const [before, after] = jp.split(text);
    return [{ sentence: `${before}${GAP}${after}`, en, text, final: /^[。！？!?」]|^$/.test(after) }];
  });
}

function toPoint(item: GrammarItem): Point {
  const functions = new Set((item.tags ?? []).filter((t) => !NOT_A_FUNCTION.has(t)));
  return {
    item,
    functions,
    near: new Set([...functions, ...FAMILIES.filter((f) => f.some((t) => functions.has(t))).flat()]),
    gaps: findGaps(item),
    ...meaningKeys(item.meaning),
  };
}

/** What the pattern attaches to, as its structure starts: a noun, a verb, a whole clause. */
const attachesTo = (item: GrammarItem): string => /^[A-Za-z]+/.exec(item.structure.replace(/^Noun/, 'N').replace(/^Verb/, 'V'))?.[0] ?? '';

/** A hand-written question: the gap, and options chosen because none of them fits. */
function writtenGap(item: GrammarItem, random: Random): { gap: Pick<Gap, 'sentence' | 'en' | 'text'>; wrong: string[] } | null {
  if (!item.quiz?.length) return null;
  const { sentence, wrong } = pickOne(item.quiz, random);
  const [before, text, after] = sentence.split(/[【】]/);
  const en = item.examples?.find((e) => e.jp === before + text + after)?.en;
  return en ? { gap: { sentence: `${before}${GAP}${after}`, en, text }, wrong } : null;
}

/** Three patterns that differ from the answer in function and meaning, and sit in the same place in a sentence. */
function pickWrong(answer: Point, gap: Gap, level: Point[], random: Random): string[] | null {
  const pool = shuffle(level, random).filter(
    (p) =>
      p.functions.size > 0 &&
      !overlaps(p.functions, answer.near) &&
      !overlaps(p.stems, answer.stems) &&
      p.gaps.some((g) => g.final === gap.final)
  );
  const same = (p: Point) => attachesTo(p.item) === attachesTo(answer.item);
  const wrong: string[] = [];
  for (const p of [...pool.filter(same), ...pool.filter((p) => !same(p))]) {
    const { text } = p.gaps.find((g) => g.final === gap.final)!;
    if ([gap.text, ...wrong].some((t) => t.includes(text) || text.includes(t))) continue;
    wrong.push(text);
    if (wrong.length === OPTIONS - 1) return wrong;
  }
  return null;
}

/** Most lessons have under ten points, so a quiz on one is filled up from the lessons before it, unless `fill` is off. */
export function grammarQuiz(
  level: GrammarItem[],
  { from, to }: LessonSpan,
  random: Random,
  fill = true,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const own = grammarQuestions(level.filter((i) => i.lesson >= from && i.lesson <= to), level, random, count);
  const earlier = fill ? level.filter((i) => i.lesson < from) : [];
  return [...own, ...grammarQuestions(earlier, level, random, count - own.length)];
}

/** One question on each point given that has a usable example, at most `count`. */
export function grammarQuestions(
  points: GrammarItem[],
  level: GrammarItem[],
  random: Random,
  count = QUESTIONS_PER_QUIZ
): Question[] {
  const all = level.map(toPoint);
  const byUid = new Map(all.map((p) => [p.item.uid, p]));
  const generatedGap = (item: GrammarItem) => {
    const answer = byUid.get(item.uid);
    if (!answer || answer.gaps.length === 0 || answer.functions.size === 0) return null;
    const gap = pickOne(answer.gaps, random);
    const wrong = pickWrong(answer, gap, all, random);
    return wrong && { gap, wrong };
  };

  const questions: Question[] = [];
  for (const item of shuffle(points, random)) {
    if (questions.length === count) break;
    const made = writtenGap(item, random) ?? generatedGap(item);
    if (!made) continue;
    const { gap, wrong } = made;
    const options = shuffle([gap.text, ...wrong], random);
    questions.push({
      uid: item.uid,
      kind: 'grammar-gap',
      prompt: gap.sentence,
      hint: gap.en,
      options,
      correct: options.indexOf(gap.text),
      about: { word: item.title, reading: '', meaning: item.meaning },
    });
  }
  return questions;
}
