import { ReactNode, useEffect, useRef } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import SpeakButton from '../../components/common/SpeakButton';
import type { Question, QuestionKind } from '../../services/quiz/question';
import { GAP } from '../../services/quiz/grammarQuestions';
import { sentenceSpeech, wordSpeech } from '../../services/speech/speechText';
import type { QuizPart } from '../../utils/customQuiz';
import { FOCUS, LINK_BUTTON, PANEL, plural, PRIMARY, SECONDARY } from '../practiceStyles';
import { itemPath } from '../search/searchUrl';
import { useScrollRestore } from '../useScrollRestore';
import { useTapGuard } from '../useTapGuard';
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

/** Some kanji examples are whole phrases, which need a smaller size to stay on a phone. */
const promptClass = (text: string, japanese: boolean) =>
  !japanese ? 'text-2xl text-slate-800' : text.length > 8 ? 'text-2xl text-emerald-950' : 'text-4xl text-emerald-950';

const OPTION = `w-full min-h-12 px-4 py-2 rounded-xl border text-left font-semibold flex items-center gap-3 transition-colors ${FOCUS}`;

interface QuizScreenProps {
  parts: QuizPart[];
  /** Ask only about the lessons in `parts`; a lesson's own quiz is filled up from the lessons before it. */
  onlyChosen?: boolean;
  /** The most questions to ask; ten unless given. */
  count?: number;
  /** What the quiz covers, for screen readers: "N5, Lesson 3". */
  title: string;
  back: { to: string; label: string };
  /** Where an item is from, shown with its question; null when that is clear. */
  source: (item: QuizItem) => string | null;
  /** What to say when the lessons can't be loaded. */
  failed: { title: string; hint: string };
  tooFew: string;
  /** Whether the result names the level of each missed item. */
  showLevel: boolean;
  /** Changes what the quiz is about. Only shown between quizzes, so a stray tap can't throw away answers. */
  picker?: ReactNode;
  /** Whether the picker was used: only then is a new quiz announced. */
  changed?: boolean;
}

/** Multiple-choice questions, one at a time, then the result, from which the missed ones can be asked again. */
export default function QuizScreen({
  parts, onlyChosen = false, count, title, back, source, failed, tooFew, showLevel, picker, changed = false,
}: QuizScreenProps) {
  const q = useQuiz(parts, onlyChosen, count);
  useScrollRestore(true, { scrollTopOnPush: true });
  const { question, chosen, choose } = q;
  const answered = chosen !== null;
  // Answering counts as a change too: on a phone, "Next" can appear over the option just tapped.
  const guard = useTapGuard(question ?? q.loading, answered);
  const right = answered && chosen === question?.correct;
  const panelRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** Set by "Next", "New quiz" and "Practise", so opening the page never moves focus. */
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

  const japanesePrompt = question?.kind !== 'meaning-to-word';
  const japaneseOptions = question?.kind !== 'word-to-meaning' && question?.kind !== 'kanji-to-meaning';
  const from = q.asked && source(q.asked);

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8 flex flex-col gap-2 md:gap-4 max-md:min-h-dvh">
      <h2 className="sr-only">Quiz: {title}</h2>
      {/* Focus stays on the choice that was pressed, so the new quiz below it has to be announced. */}
      <p aria-live="polite" className="sr-only">
        {changed && q.loading && 'Loading the quiz…'}
        {changed && question && q.position === 1 && !q.practice && `New quiz: ${title}, ${plural(q.total, 'question')}.`}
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
            {q.practice && 'Practice: '}
            <span className="sr-only">Question </span>
            {q.position} / {q.total}
          </p>
        )}
      </div>

      {(!question || (q.position === 1 && !q.practice)) && picker}

      {q.loading && <div className={PANEL} aria-busy="true">Loading the quiz…</div>}

      {q.failed && (
        <div className={PANEL}>
          <div role="alert">
            <p className="text-lg font-bold text-red-700">
              {failed.title}
            </p>
            <p className="mt-2 text-slate-700">
              Check your connection, then retry{failed.hint}.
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
            {from && <p className="mt-3 text-xs text-slate-600">{`From ${from}`}</p>}
          </div>

          <ol {...guard} aria-labelledby="quiz-ask" className="flex flex-col gap-2">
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
          <div {...guard} className={answered ? 'sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 md:static' : 'md:py-3'}>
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
          <div {...guard} ref={panelRef} tabIndex={-1} className={PANEL}>
            {q.total === 0 ? (
              <p className="text-lg font-bold text-slate-800">{tooFew}</p>
            ) : (
              <Result
                total={q.total}
                missed={q.missed}
                toReview={q.toReview}
                notInReview={q.notInReview}
                saved={q.saved}
                onAdd={q.addToReview}
                showLevel={showLevel}
              />
            )}
          </div>
          <div {...guard} className="flex flex-col gap-2 pb-4">
            {q.missed.length > 0 && (
              <button type="button" onClick={() => go(q.practise)} className={PRIMARY}>
                {q.missed.length === 1 ? 'Practise this one again' : `Practise these ${q.missed.length} again`}
              </button>
            )}
            {q.total > 0 && (
              <button type="button" onClick={() => go(q.restart)} className={q.missed.length > 0 ? SECONDARY : PRIMARY}>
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
  notInReview: number;
  saved: boolean;
  onAdd: () => Promise<void>;
  showLevel: boolean;
}

function Result({ total, missed, toReview, notInReview, saved, onAdd, showLevel }: ResultProps) {
  const noteRef = useRef<HTMLParagraphElement>(null);
  const added = useRef(false);

  // The button that was pressed is gone: focus goes to what it did.
  useEffect(() => {
    if (added.current && notInReview === 0) noteRef.current?.focus();
  }, [notInReview]);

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
        <p ref={noteRef} tabIndex={-1} className="mt-4 text-sm text-slate-700 focus:outline-none">
          {plural(toReview, 'missed card')} added to today's Review.
          {!saved && " Your browser isn't saving progress, so this lasts until you close the page."}
        </p>
      )}
      {notInReview > 0 && (
        <button
          type="button"
          onClick={() => {
            added.current = true;
            void onAdd();
          }}
          className={`mt-4 ${SECONDARY}`}
        >
          Add {plural(notInReview, 'missed card')} to Review
        </button>
      )}
    </>
  );
}
