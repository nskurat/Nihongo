import type { LastLesson } from '../store/useAppStore';
import type { LevelType } from '../types/japanese';
import { CUSTOM_QUIZ_PATH, LevelSpan, quizLevels, QuizSection } from './decks';
import { LESSON_RANGES } from './levels';

/** A quiz put together on `/quiz`: what to ask about, and which lessons of which levels. */
export interface CustomQuiz {
  sections: QuizSection[];
  /** Easiest level first, one span each. */
  spans: LevelSpan[];
  /** The most questions to ask. */
  count: number;
}

/** One section of a quiz, with the lessons it is asked at. */
export interface QuizPart {
  section: QuizSection;
  spans: LevelSpan[];
}

export const QUIZ_SECTIONS: readonly QuizSection[] = ['vocab', 'kanji', 'grammar'];
export const LEVELS = Object.keys(LESSON_RANGES) as LevelType[];
/** The first one is used when the address says nothing. */
export const QUIZ_LENGTHS = [10, 20, 30] as const;
const SECTIONS_PARAM = 'ask';
const LENGTH_PARAM = 'count';

export const wholeLevel = (level: LevelType): LevelSpan => ({ level, from: LESSON_RANGES[level].min, to: LESSON_RANGES[level].max });

/** "3-8" or "3"; anything that is not a range of this level means the whole level. */
function parseSpan(level: LevelType, raw: string): LevelSpan {
  const match = /^(\d+)(?:-(\d+))?$/.exec(raw);
  if (!match) return wholeLevel(level);
  const ends = [Number(match[1]), Number(match[2] ?? match[1])].sort((a, b) => a - b);
  const { min, max } = LESSON_RANGES[level];
  return ends[0] < min || ends[1] > max ? wholeLevel(level) : { level, from: ends[0], to: ends[1] };
}

/** `?ask=vocab-kanji&n5=1-10&n4=3&count=20`. null when the address says nothing about a quiz. */
export function parseCustomQuiz(query: URLSearchParams): CustomQuiz | null {
  const asked = query.get(SECTIONS_PARAM)?.toLowerCase().split('-') ?? [];
  const sections = QUIZ_SECTIONS.filter((s) => asked.includes(s));
  const spans = LEVELS.flatMap((level) => {
    const raw = query.get(level.toLowerCase());
    return raw === null ? [] : [parseSpan(level, raw)];
  });
  const count = QUIZ_LENGTHS.find((n) => String(n) === query.get(LENGTH_PARAM)) ?? QUIZ_LENGTHS[0];
  return sections.length || spans.length ? { sections, spans, count } : null;
}

function toQuery({ sections, spans, count }: CustomQuiz): string {
  const query = new URLSearchParams({ [SECTIONS_PARAM]: sections.join('-') });
  for (const { level, from, to } of spans) query.set(level.toLowerCase(), from === to ? String(from) : `${from}-${to}`);
  if (count !== QUIZ_LENGTHS[0]) query.set(LENGTH_PARAM, String(count));
  return query.toString();
}

export const setupPath = (quiz: CustomQuiz): string => `${CUSTOM_QUIZ_PATH}?${toQuery(quiz)}`;
export const runPath = (quiz: CustomQuiz): string => `${CUSTOM_QUIZ_PATH}/run?${toQuery(quiz)}`;

/** What the page starts with: everything up to the last lesson opened, or all of N5 for a new visitor. */
export function suggestQuiz(last: LastLesson | null): CustomQuiz {
  if (!last) return { sections: ['vocab'], spans: [wholeLevel('N5')], count: QUIZ_LENGTHS[0] };
  const { level, lesson } = last;
  const section = QUIZ_SECTIONS.find((s) => s === last.section && quizLevels(s).includes(level)) ?? 'vocab';
  return { sections: [section], spans: [{ level, from: LESSON_RANGES[level].min, to: lesson }], count: QUIZ_LENGTHS[0] };
}

/** The sections that can be asked, each at the chosen levels that have a quiz on it. Empty: no quiz. */
export const quizParts = ({ sections, spans }: Pick<CustomQuiz, 'sections' | 'spans'>): QuizPart[] =>
  sections
    .map((section) => ({ section, spans: spans.filter((s) => quizLevels(section).includes(s.level)) }))
    .filter((part) => part.spans.length > 0);

/** "N5 Lessons 1 to 10, N4 Lesson 3" */
export const spansTitle = (spans: LevelSpan[]): string =>
  spans.map(({ level, from, to }) => `${level} ${from === to ? `Lesson ${from}` : `Lessons ${from} to ${to}`}`).join(', ');
