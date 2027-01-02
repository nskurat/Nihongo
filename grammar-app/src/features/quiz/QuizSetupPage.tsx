import { useState } from 'react';
import { Check } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DEFAULT_LAST_LESSON, useAppStore } from '../../store/useAppStore';
import type { LevelType } from '../../types/japanese';
import {
  CustomQuiz, LEVELS, parseCustomQuiz, QUIZ_LENGTHS, QUIZ_SECTIONS, quizParts, runPath, setupPath, suggestQuiz, wholeLevel,
} from '../../utils/customQuiz';
import type { LevelSpan } from '../../utils/decks';
import { LESSON_RANGES } from '../../utils/levels';
import { SECTIONS } from '../../utils/sections';
import { FOCUS, PRIMARY } from '../practiceStyles';
import { useScrollRestore } from '../useScrollRestore';
import { NAMES } from './names';

const TOGGLE = `relative flex-auto min-h-12 px-3 min-[380px]:px-5 md:px-8 rounded-xl border font-semibold text-sm cursor-pointer transition-colors ${FOCUS}`;
const TOGGLE_ON = 'bg-emerald-50 border-emerald-700 text-emerald-900';
const TOGGLE_OFF = 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100';
const LENGTH =
  'relative flex-1 min-h-12 inline-flex items-center justify-center rounded-xl border font-semibold text-sm cursor-pointer transition-colors bg-white border-slate-300 text-slate-700 hover:bg-slate-100 has-checked:bg-emerald-50 has-checked:border-emerald-700 has-checked:text-emerald-900 has-focus-visible:ring-2 has-focus-visible:ring-offset-2 has-focus-visible:ring-indigo-600';
const SELECT = `min-h-11 px-2 rounded-lg border border-slate-400 bg-white font-semibold text-slate-800 cursor-pointer ${FOCUS}`;

/** Why the quiz can't start; null when it can. */
function noteFor({ sections, spans }: CustomQuiz): string | null {
  if (sections.length === 0) return 'Choose what to ask about.';
  if (spans.length === 0) return 'Choose at least one level.';
  return null;
}

const isWhole = ({ level, from, to }: LevelSpan) => from === LESSON_RANGES[level].min && to === LESSON_RANGES[level].max;

/** "Up to 20 questions on vocabulary and kanji: N5 lessons 1–10, all of N4". Short lessons can give fewer. */
function summary({ sections, spans, count }: CustomQuiz): string {
  const names = sections.map((s) => NAMES[s].title);
  const asked = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const lessons = spans.map((s) =>
    isWhole(s) ? `all of ${s.level}` : s.from === s.to ? `${s.level} lesson ${s.from}` : `${s.level} lessons ${s.from}–${s.to}`
  );
  return `Up to ${count} questions on ${asked}: ${lessons.join(', ')}`;
}

/** `/quiz`: choose what to ask about and which lessons, then start. The address keeps the choices. */
export default function QuizSetupPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  useScrollRestore(true, { scrollTopOnPush: true });
  const lastLesson = useAppStore((state) => state.lastLesson);
  const [quiz, setQuiz] = useState(
    () => parseCustomQuiz(search) ?? suggestQuiz(lastLesson === DEFAULT_LAST_LESSON ? null : lastLesson)
  );
  /** Lessons of a level that was switched off, for when it is switched on again. */
  const [spanOf, setSpanOf] = useState<Partial<Record<LevelType, LevelSpan>>>({});
  const { sections, spans, count } = quiz;
  const ready = quizParts(quiz).length > 0;
  const note = noteFor(quiz);

  const change = (next: CustomQuiz) => {
    setQuiz(next);
    navigate(setupPath(next), { replace: true });
  };

  const toggleLevel = (level: LevelType) => {
    const current = spans.find((s) => s.level === level);
    if (current) setSpanOf({ ...spanOf, [level]: current });
    change({
      ...quiz,
      spans: LEVELS.flatMap((l) => {
        const span = spans.find((s) => s.level === l);
        if (l !== level) return span ? [span] : [];
        return span ? [] : [spanOf[l] ?? wholeLevel(l)];
      }),
    });
  };

  /** Moving one end past the other takes the other along. */
  const setEnd = (level: LevelType, end: 'from' | 'to', lesson: number) =>
    change({
      ...quiz,
      spans: spans.map((s) => {
        if (s.level !== level) return s;
        return end === 'from' ? { level, from: lesson, to: Math.max(lesson, s.to) } : { level, from: Math.min(lesson, s.from), to: lesson };
      }),
    });

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8">
      <h2 className="text-2xl font-extrabold text-slate-900">Make a quiz</h2>

      <form
        className="mt-4 md:mt-6 space-y-5 md:space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) navigate(runPath(quiz));
        }}
      >
        <fieldset>
          <legend className="font-bold text-slate-800">What to ask about</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUIZ_SECTIONS.map((section) => (
              <Toggle
                key={section}
                on={sections.includes(section)}
                label={SECTIONS.find((s) => s.id === section)!.label}
                onClick={() => change({ ...quiz, sections: QUIZ_SECTIONS.filter((s) => sections.includes(s) !== (s === section)) })}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-bold text-slate-800">Levels</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEVELS.map((level) => (
              <Toggle key={level} on={spans.some((s) => s.level === level)} label={level} onClick={() => toggleLevel(level)} />
            ))}
          </div>
        </fieldset>

        {spans.length > 0 && (
          <fieldset>
            <legend className="font-bold text-slate-800">Lessons</legend>
            <ul className="mt-2 bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
              {spans.map(({ level, from, to }) => (
                <li key={level} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                  <span className="w-8 font-extrabold text-emerald-800">{level}</span>
                  <LessonSelect level={level} end="first" value={from} onChange={(n) => setEnd(level, 'from', n)} />
                  <span className="text-slate-600">to</span>
                  <LessonSelect level={level} end="last" value={to} onChange={(n) => setEnd(level, 'to', n)} />
                  {isWhole({ level, from, to }) ? (
                    <span className="ml-auto text-sm text-slate-600">All {LESSON_RANGES[level].max}</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`All ${LESSON_RANGES[level].max} lessons of ${level}`}
                      onClick={() => change({ ...quiz, spans: spans.map((s) => (s.level === level ? wholeLevel(level) : s)) })}
                      className={`ml-auto min-h-11 px-2 -mr-2 rounded-lg text-sm font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-2 hover:decoration-emerald-800 cursor-pointer ${FOCUS}`}
                    >
                      All {LESSON_RANGES[level].max}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        <fieldset>
          <legend className="font-bold text-slate-800">Number of questions</legend>
          <div className="mt-2 flex gap-2">
            {QUIZ_LENGTHS.map((n) => (
              <label key={n} className={LENGTH}>
                <input type="radio" name="count" checked={n === count} onChange={() => change({ ...quiz, count: n })} className="sr-only" />
                {n}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Stays in reach on a phone, where five levels push it off the screen. */}
        <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 border-t border-slate-200 md:static md:mx-0 md:px-0 md:pb-0 md:border-0">
          <p role="status" className="mb-2 text-sm text-slate-700">{note ?? summary(quiz)}</p>
          <button
            type="submit"
            aria-disabled={!ready || undefined}
            className={`w-full ${ready ? PRIMARY : `min-h-12 px-3 rounded-xl font-bold text-sm bg-slate-200 text-slate-600 cursor-not-allowed ${FOCUS}`}`}
          >
            Start quiz
          </button>
        </div>
      </form>
    </main>
  );
}

function Toggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`${TOGGLE} ${on ? TOGGLE_ON : TOGGLE_OFF}`}>
      {/* Out of the text's way, so nothing moves when one is pressed. */}
      {on && <Check size={12} aria-hidden="true" className="absolute left-1.5 md:left-3 top-1/2 -translate-y-1/2 max-[379px]:hidden" />}
      {label}
    </button>
  );
}

interface LessonSelectProps {
  level: LevelType;
  end: 'first' | 'last';
  value: number;
  onChange: (lesson: number) => void;
}

function LessonSelect({ level, end, value, onChange }: LessonSelectProps) {
  const { min, max } = LESSON_RANGES[level];
  return (
    <select aria-label={`${level}, ${end} lesson`} value={value} onChange={(e) => onChange(Number(e.target.value))} className={SELECT}>
      {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
        <option key={n} value={n}>{n}</option>
      ))}
    </select>
  );
}
