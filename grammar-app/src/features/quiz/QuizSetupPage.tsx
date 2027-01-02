import { useState } from 'react';
import { Check } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DEFAULT_LAST_LESSON, useAppStore } from '../../store/useAppStore';
import type { LevelType } from '../../types/japanese';
import {
  CustomQuiz, LEVELS, parseCustomQuiz, QUIZ_LENGTHS, QUIZ_SECTIONS, quizParts, runPath, setupPath, suggestQuiz, wholeLevel,
} from '../../utils/customQuiz';
import { hasGrammarQuiz, LevelSpan } from '../../utils/decks';
import { LESSON_RANGES } from '../../utils/levels';
import { SECTIONS } from '../../utils/sections';
import { FOCUS, PRIMARY } from '../practiceStyles';

const TOGGLE = `relative flex-auto min-h-12 px-3 min-[380px]:px-5 md:px-8 rounded-xl border font-semibold text-sm cursor-pointer transition-colors ${FOCUS}`;
const TOGGLE_ON = 'bg-emerald-50 border-emerald-700 text-emerald-900';
const TOGGLE_OFF = 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100';
const LENGTH =
  'relative flex-1 min-h-12 inline-flex items-center justify-center rounded-xl border font-semibold text-sm cursor-pointer transition-colors bg-white border-slate-300 text-slate-700 hover:bg-slate-100 has-checked:bg-emerald-50 has-checked:border-emerald-700 has-checked:text-emerald-900 has-focus-visible:ring-2 has-focus-visible:ring-offset-2 has-focus-visible:ring-indigo-600';
const SELECT = `min-h-11 px-2 rounded-lg border border-slate-400 bg-white font-semibold text-slate-800 cursor-pointer ${FOCUS}`;

/** Why the quiz can't start, or what it leaves out; null when there is nothing to say. */
function noteFor({ sections, spans }: CustomQuiz): string | null {
  if (sections.length === 0) return 'Choose what to ask about.';
  if (spans.length === 0) return 'Choose at least one level.';
  const without = sections.includes('grammar') ? spans.filter((s) => !hasGrammarQuiz(s.level)).map((s) => s.level) : [];
  if (without.length === 0) return null;
  if (quizParts({ sections, spans }).length === 0) {
    return 'Grammar quizzes start at N3. Choose N3 or higher, or add vocabulary or kanji.';
  }
  return `Grammar quizzes start at N3, so ${without.join(' and ')} will have no grammar questions.`;
}

/** `/quiz`: choose what to ask about and which lessons, then start. The address keeps the choices. */
export default function QuizSetupPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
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
      <p className="mt-1 text-slate-600">Questions are shared evenly between everything you choose.</p>

      <form
        className="mt-6 space-y-6"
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
                  <span className="ml-auto text-sm text-slate-600 max-[379px]:hidden">of {LESSON_RANGES[level].max}</span>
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
          <p className="mt-2 text-sm text-slate-600">A small choice of lessons can give fewer.</p>
        </fieldset>

        <div>
          <p role="status" className={note ? 'mb-3 text-sm text-slate-700' : ''}>{note}</p>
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
