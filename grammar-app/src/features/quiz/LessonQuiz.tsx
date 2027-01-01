import { ReactNode, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { LevelType } from '../../types/japanese';
import {
  defaultMix,
  QuizChoice,
  QuizDeck,
  quizLevels,
  quizPath,
  QuizScope,
  quizScopes,
  quizSpans,
} from '../../utils/decks';
import { FOCUS } from '../practiceStyles';
import { NAMES } from './names';
import QuizScreen from './QuizScreen';

interface LessonQuizProps {
  level: LevelType;
  deck: QuizDeck;
  choice: QuizChoice;
}

/** The quiz opened from a lesson, which can widen to earlier lessons, the level or several levels. */
export default function LessonQuiz({ level, deck, choice }: LessonQuizProps) {
  const { section, lesson } = deck;
  const { scope } = choice;
  /** The mix to go back to after a look at another choice. */
  const [mix, setMix] = useState(scope === 'mix' ? choice.levels : defaultMix(level, section));
  const [changed, setChanged] = useState(false);

  const onChoice = (next: QuizChoice) => {
    setChanged(true);
    if (next.scope === 'mix') setMix(next.levels);
  };

  return (
    <QuizScreen
      parts={[{ section, spans: quizSpans(lesson, choice) }]}
      title={`${NAMES[section].title}, ${choiceTitle(lesson, choice)}`}
      back={{ to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `Lesson ${lesson}` }}
      source={(item) => {
        if (scope === 'mix') return `${item.level} Lesson ${item.lesson}`;
        return scope === 'lesson' && item.lesson === lesson ? null : `Lesson ${item.lesson}`;
      }}
      failed={
        scope === 'mix'
          ? { title: "Couldn't load these levels", hint: ', or choose fewer levels' }
          : { title: "Couldn't load this quiz", hint: '' }
      }
      tooFew={`${scope === 'lesson' ? 'This lesson has' : 'These lessons have'} too few ${NAMES[section].items} for a quiz`}
      showLevel={scope === 'mix'}
      picker={<ChoicePicker level={level} deck={deck} choice={choice} mix={mix} onChoice={onChoice} />}
      changed={changed}
    />
  );
}

function choiceTitle(lesson: number, { scope, levels }: QuizChoice): string {
  if (scope === 'lesson') return `${levels[0]}, Lesson ${lesson}`;
  if (scope === 'to-here') return `${levels[0]}, Lessons 1 to ${lesson}`;
  return `all of ${levels.join(', ')}`;
}

const SEGMENTS = 'flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200';
const SEGMENT = `min-h-11 px-1 whitespace-nowrap inline-flex items-center justify-center gap-1 rounded-lg text-center text-sm font-semibold ${FOCUS}`;
const SEGMENT_ON = 'bg-white text-emerald-800 shadow-sm';
const SEGMENT_OFF = 'text-slate-700 hover:bg-slate-100';

interface ChoicePickerProps extends LessonQuizProps {
  /** What "Mix levels" starts with. */
  mix: LevelType[];
  onChoice: (choice: QuizChoice) => void;
}

/** What to ask about. Each choice starts a new quiz and replaces the page, so Back still leaves the quiz. */
function ChoicePicker({ level, deck, choice, mix, onChoice }: ChoicePickerProps) {
  const labels: Record<QuizScope, ReactNode> = {
    lesson: 'This lesson',
    'to-here': <><span className="max-[379px]:hidden">Lessons</span> 1–{deck.lesson}</>,
    level: `All of ${level}`,
    mix: 'Mix levels',
  };
  const choices = quizScopes(level, deck.lesson).map((scope) => ({ scope, levels: scope === 'mix' ? mix : [level] }));
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Lessons in this quiz" className={SEGMENTS}>
        {choices.map(({ scope, levels }) => (
          <Link
            key={scope}
            to={quizPath(level, deck, { scope, levels })}
            replace
            onClick={() => onChoice({ scope, levels })}
            // Narrow phones have no room for the word "Lessons".
            aria-label={scope === 'to-here' ? `Lessons 1–${deck.lesson}` : undefined}
            aria-current={scope === choice.scope ? 'page' : undefined}
            className={`flex-auto ${SEGMENT} ${scope === choice.scope ? SEGMENT_ON : SEGMENT_OFF}`}
          >
            {labels[scope]}
          </Link>
        ))}
      </nav>
      {choice.scope === 'mix' && <LevelToggles level={level} deck={deck} mix={mix} onChoice={onChoice} />}
    </div>
  );
}

/** The levels in a mix. The lesson's own level stays in, and so does the last other one: without it this is no mix. */
function LevelToggles({ level, deck, mix, onChoice }: Omit<ChoicePickerProps, 'choice'>) {
  const navigate = useNavigate();
  const toggle = (l: LevelType) => {
    // From `mix`, not the address, which lags behind quick presses.
    const levels = quizLevels(deck.section).filter((x) => mix.includes(x) !== (x === l));
    onChoice({ scope: 'mix', levels });
    navigate(quizPath(level, deck, { scope: 'mix', levels }), { replace: true });
  };
  return (
    <div role="group" aria-label="Levels to mix" aria-describedby="mix-note">
      <div className={SEGMENTS}>
        {quizLevels(deck.section).map((l) => {
          const on = mix.includes(l);
          const fixed = on && (l === level || mix.length === 2);
          const Icon = fixed ? Lock : Check;
          return (
            <button
              key={l}
              type="button"
              aria-pressed={on}
              aria-disabled={fixed || undefined}
              onClick={() => !fixed && toggle(l)}
              className={`flex-1 ${SEGMENT} ${fixed ? 'cursor-default' : 'cursor-pointer'} ${on ? SEGMENT_ON : SEGMENT_OFF}`}
            >
              {/* Always there, so the levels stay in place when one is pressed. */}
              <Icon size={14} aria-hidden="true" className={`shrink-0 ${on ? '' : 'invisible'}`} />
              {l}
            </button>
          );
        })}
      </div>
      <p id="mix-note" className="mt-1 text-center text-xs text-slate-600">
        Whole levels: {level} and at least one more.
      </p>
    </div>
  );
}
