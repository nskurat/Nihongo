import { ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import SpeakButton from '../../components/common/SpeakButton';
import type { Question, QuestionKind } from '../../services/quiz/question';
import { GAP } from '../../services/quiz/grammarQuestions';
import { sentenceSpeech, wordSpeech } from '../../services/speech/speechText';
import type { LevelType } from '../../types/japanese';
import {
  defaultMix,
  QuizChoice,
  QuizDeck,
  quizLevels,
  quizPath,
  QuizScope,
  quizScopes,
  QuizSection,
  quizSpans,
} from '../../utils/decks';
import { FOCUS, LINK_BUTTON, PANEL, plural, PRIMARY, SECONDARY } from '../practiceStyles';
import { itemPath } from '../search/searchUrl';
import { QuizItem, useQuiz } from './useQuiz';

const ASK: Record<QuestionKind, string> = {
  'word-to-meaning': 'What does this mean?',
  'meaning-to-word': 'Which word means this?',
  'kanji-to-meaning': 'What does this kanji mean?',
  reading: 'How is this read?',
  'grammar-gap': 'Which one fits?',
  'te-form': 'Which is the て-form?',
  'ta-form': 'Which is the plain past (た-form)?',
  'nai-form': 'Which is the plain negative (ない-form)?',
  'dictionary-form': 'Which is the dictionary form?',
  'adjective-negative': 'Which is the negative?',
  'adjective-past': 'Which is the past?',
};

const SHOW_MEANING = new Set<QuestionKind>(['word-to-meaning', 'kanji-to-meaning', 'reading', 'grammar-gap']);

const NAMES: Record<QuizSection, { title: string; items: string }> = {
  vocab: { title: 'vocabulary', items: 'words' },
  kanji: { title: 'kanji', items: 'kanji' },
  grammar: { title: 'grammar', items: 'patterns' },
};

/** Some kanji examples are whole phrases, which need a smaller size to stay on a phone. */
const promptClass = (text: string, japanese: boolean) =>
  !japanese ? 'text-2xl text-slate-800' : text.length > 8 ? 'text-2xl text-emerald-950' : 'text-4xl text-emerald-950';

const OPTION = `w-full min-h-12 px-4 py-2 rounded-xl border text-left font-semibold flex items-center gap-3 transition-colors ${FOCUS}`;

interface QuizRunnerProps {
  level: LevelType;
  deck: QuizDeck;
  choice: QuizChoice;
}

/** Ten multiple-choice questions, one at a time, then the result. */
export default function QuizRunner({ level, deck, choice }: QuizRunnerProps) {
  const { section, lesson } = deck;
  const q = useQuiz(section, quizSpans(lesson, choice));
  const { question, chosen, choose } = q;
  const answered = chosen !== null;
  const right = answered && chosen === question?.correct;
  const panelRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** The mix to go back to after a look at another choice. */
  const [mix, setMix] = useState(choice.scope === 'mix' ? choice.levels : defaultMix(level, section));
  /** Whether a choice was made on this page: opening it announces nothing. */
  const [changed, setChanged] = useState(false);
  /** Set by "Next" and "New quiz", so opening the page never moves focus. */
  const moveFocus = useRef(false);

  useEffect(() => {
    if (answered) nextRef.current?.focus();
    else if (moveFocus.current) {
      moveFocus.current = false;
      panelRef.current?.focus();
      window.scrollTo?.({ top: 0 });
    }
  }, [answered, question]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!question || answered || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element).closest?.('input, select, textarea') || document.querySelector('dialog[open]')) return;
      const option = Number(e.key) - 1;
      if (e.key.trim() && option in question.options) choose(option);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const go = (action: () => void) => {
    moveFocus.current = true;
    action();
  };

  const onChoice = ({ scope, levels }: QuizChoice) => {
    setChanged(true);
    if (scope === 'mix') setMix(levels);
  };

  const japanesePrompt = question?.kind !== 'meaning-to-word';
  const japaneseOptions = question?.kind !== 'word-to-meaning' && question?.kind !== 'kanji-to-meaning';
  const back = { to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `Lesson ${lesson}` };

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8 flex flex-col gap-2 md:gap-4 max-md:min-h-dvh">
      <h2 className="sr-only">{`Quiz: ${NAMES[section].title}, ${choiceTitle(lesson, choice)}`}</h2>
      {/* Focus stays on the choice that was pressed, so the new quiz below it has to be announced. */}
      <p aria-live="polite" className="sr-only">
        {changed && q.loading && 'Loading the quiz…'}
        {changed && question && q.position === 1 && `New quiz: ${choiceTitle(lesson, choice)}, ${plural(q.total, 'question')}.`}
      </p>
      <div className="flex items-center justify-between min-h-11">
        <Link
          to={back.to}
          className={`inline-flex items-center gap-1.5 min-h-11 pr-3 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-800 ${FOCUS}`}
        >
          <ArrowLeft size={18} aria-hidden="true" /> {back.label}
        </Link>
        {question && (
          <p className="text-sm font-semibold text-slate-600">
            <span className="sr-only">Question </span>
            {q.position} / {q.total}
          </p>
        )}
      </div>

      {/* Only between quizzes, so a stray tap can't throw away answers. */}
      {(!question || q.position === 1) && (
        <ChoicePicker level={level} deck={deck} choice={choice} mix={mix} onChoice={onChoice} />
      )}

      {q.loading && <div className={PANEL} aria-busy="true">Loading the quiz…</div>}

      {q.failed && (
        <div className={PANEL}>
          <div role="alert">
            <p className="text-lg font-bold text-red-700">
              {choice.scope === 'mix' ? "Couldn't load these levels" : "Couldn't load this quiz"}
            </p>
            <p className="mt-2 text-slate-700">
              Check your connection, then retry{choice.scope === 'mix' && ', or choose fewer levels'}.
            </p>
          </div>
          {/* A failed chunk can only be fetched again by a reload (see SectionLayout). */}
          <button type="button" onClick={() => window.location.reload()} className={`mt-4 ${SECONDARY}`}>
            Retry
          </button>
        </div>
      )}

      {question && (
        <>
          <div
            ref={panelRef}
            tabIndex={-1}
            className="flex-1 md:flex-none min-h-36 md:min-h-48 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex flex-col items-center justify-center text-center focus:outline-none"
          >
            <p id="quiz-ask" className="text-sm text-slate-600">{ASK[question.kind]}</p>
            <p
              lang={japanesePrompt ? 'ja' : undefined}
              className={`mt-3 font-bold break-words max-w-full ${promptClass(question.prompt, japanesePrompt)}`}
            >
              {question.kind === 'grammar-gap' ? <Sentence text={question.prompt} /> : question.prompt}
            </p>
            {question.promptReading && question.promptReading !== question.prompt && (
              <p lang="ja" className="mt-2 text-lg text-slate-700">{question.promptReading}</p>
            )}
            {question.hint && <p className="mt-3 text-slate-700">{question.hint}</p>}
            {q.asked && (choice.scope !== 'lesson' || q.asked.lesson !== lesson) && (
              <p className="mt-3 text-xs text-slate-600">From {choice.scope === 'mix' && `${q.asked.level} `}Lesson {q.asked.lesson}</p>
            )}
          </div>

          <ol aria-labelledby="quiz-ask" className="flex flex-col gap-2">
            {question.options.map((option, i) => (
              <li key={option}>
                <Option
                  number={i + 1}
                  lang={japaneseOptions ? 'ja' : undefined}
                  state={!answered ? 'open' : i === question.correct ? 'right' : i === chosen ? 'wrong' : 'other'}
                  onClick={() => choose(i)}
                >
                  {option}
                </Option>
              </li>
            ))}
          </ol>

          {/* Until there is an answer it is empty, and must not cover the last option. */}
          <div className={answered ? 'sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 md:static' : 'md:py-3'}>
            <div className="flex items-center justify-between gap-3">
              <div role="status" className="min-w-0">
                {answered && (
                  <>
                    <p className={`flex items-center gap-1.5 font-bold ${right ? 'text-emerald-800' : 'text-red-700'}`}>
                      {right ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                      {right ? 'Correct' : 'Not quite'}
                    </p>
                    <WordLine {...question.about} />
                    {/* The right option may be behind this bar. The other kinds show the meaning above. */}
                    {SHOW_MEANING.has(question.kind) && (
                      <p className="text-sm text-slate-600">{question.about.meaning}</p>
                    )}
                  </>
                )}
              </div>
              {/* A kanji on its own has several readings, so there is no one sound to play. */}
              {answered && question.kind !== 'kanji-to-meaning' && (
                <SpeakButton {...spoken(question)} />
              )}
            </div>
            {answered ? (
              <button ref={nextRef} type="button" onClick={() => go(q.next)} className={`mt-3 w-full ${PRIMARY}`}>
                {q.position === q.total ? 'See result' : 'Next'}
              </button>
            ) : (
              <p className="text-center text-xs text-slate-600 max-md:hidden">Keys: 1 to 4 choose an answer</p>
            )}
          </div>
        </>
      )}

      {!q.loading && !q.failed && !question && (
        <>
          <div ref={panelRef} tabIndex={-1} className={PANEL}>
            {q.total === 0 ? (
              <p className="text-lg font-bold text-slate-800">{choice.scope === 'lesson' ? 'This lesson has' : 'These lessons have'} too few {NAMES[section].items} for a quiz</p>
            ) : (
              <Result total={q.total} missed={q.missed} toReview={q.toReview} showLevel={choice.scope === 'mix'} />
            )}
          </div>
          <div className="flex flex-col gap-2 pb-4">
            {q.total > 0 && (
              <button type="button" onClick={() => go(q.restart)} className={PRIMARY}>
                New quiz
              </button>
            )}
            <Link to={back.to} className={`${LINK_BUTTON} ${SECONDARY}`}>
              Back to {back.label}
            </Link>
          </div>
        </>
      )}
    </main>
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

interface ChoicePickerProps extends QuizRunnerProps {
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

/** What the answer's audio button plays: for a gap, the whole sentence with the pattern in it. */
function spoken({ kind, prompt, options, correct, about }: Question): { text: string; label: string } {
  if (kind !== 'grammar-gap') return { text: wordSpeech(about.word, about.reading), label: about.word };
  const sentence = prompt.replace(GAP, options[correct]);
  return { text: sentenceSpeech(sentence), label: sentence };
}

/** A sentence with a gap. The gap never breaks over two lines and is read out as "blank". */
function Sentence({ text }: { text: string }) {
  const [before, after] = text.split(GAP);
  return (
    <>
      {before}
      <span aria-hidden="true" className="whitespace-nowrap">{GAP}</span>
      <span lang="en" className="sr-only"> blank </span>
      {after}
    </>
  );
}

/** How an item is listed: what it is called, and how it is read. */
function nameOf(item: QuizItem): { word: string; reading: string } {
  if ('title' in item) return { word: item.title, reading: '' };
  if ('kanji' in item) return { word: item.kanji, reading: [...(item.onyomi ?? []), ...(item.kunyomi ?? [])].join('、') };
  return { word: item.word, reading: item.reading };
}

function WordLine({ word, reading }: { word: string; reading: string }) {
  return (
    <p lang="ja" className="text-slate-800 break-words">
      <span className="font-bold">{word}</span>
      {reading && reading !== word && <span className="ml-2 text-sm text-slate-600">{reading}</span>}
    </p>
  );
}

const STATES = {
  open: { className: 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 cursor-pointer', note: '' },
  right: { className: 'bg-emerald-50 border-emerald-700 text-emerald-950', note: 'Correct answer: ' },
  wrong: { className: 'bg-red-50 border-red-700 text-red-950', note: 'Your answer: ' },
  other: { className: 'bg-white border-slate-200 text-slate-600', note: '' },
};

interface OptionProps {
  number: number;
  lang?: string;
  state: keyof typeof STATES;
  onClick: () => void;
  children: ReactNode;
}

function Option({ number, lang, state, onClick, children }: OptionProps) {
  return (
    <button type="button" disabled={state !== 'open'} onClick={onClick} className={`${OPTION} ${STATES[state].className}`}>
      <span aria-hidden="true" className="w-5 shrink-0 text-sm text-slate-600">
        {state === 'right' ? <Check size={18} className="text-emerald-800" /> : state === 'wrong' ? <X size={18} className="text-red-700" /> : number}
      </span>
      <span className="min-w-0 break-words">
        {STATES[state].note && <span className="sr-only">{STATES[state].note}</span>}
        <span lang={lang} className={lang ? 'text-lg' : ''}>{children}</span>
      </span>
    </button>
  );
}

interface ResultProps {
  total: number;
  missed: QuizItem[];
  toReview: number;
  showLevel: boolean;
}

function Result({ total, missed, toReview, showLevel }: ResultProps) {
  return (
    <>
      <p className="text-2xl font-extrabold text-slate-800">
        {total - missed.length} of {total} correct
      </p>
      {missed.length > 0 && (
        <>
          <h3 className="mt-5 self-start font-bold text-slate-800">To look at again</h3>
          <ul className="mt-2 w-full text-left divide-y divide-slate-200 border-y border-slate-200">
            {missed.map((card) => (
              <li key={card.uid}>
                <Link
                  to={itemPath({ type: card.section, level: card.level, lesson: card.lesson, uid: card.uid })}
                  className={`block py-2.5 px-1 rounded-lg hover:bg-slate-50 ${FOCUS}`}
                >
                  <WordLine {...nameOf(card)} />
                  <span className="block text-sm text-slate-600">{card.meaning}</span>
                  {showLevel && <span className="block text-xs text-slate-600">{card.level} Lesson {card.lesson}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {toReview > 0 && (
        <p className="mt-4 text-sm text-slate-700">{plural(toReview, 'missed card')} added to today's Review.</p>
      )}
    </>
  );
}
