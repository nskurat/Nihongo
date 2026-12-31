import { ReactNode, useEffect, useRef } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import SpeakButton from '../../components/common/SpeakButton';
import type { QuestionKind } from '../../services/quiz/question';
import { wordSpeech } from '../../services/speech/speechText';
import type { LevelType } from '../../types/japanese';
import type { Deck } from '../../utils/decks';
import { isKanji, StudyCard } from '../flashcards/loadDeck';
import { FOCUS, LINK_BUTTON, PANEL, plural, PRIMARY, SECONDARY } from '../practiceStyles';
import { itemPath } from '../search/searchUrl';
import { useQuiz } from './useQuiz';

const ASK: Record<QuestionKind, string> = {
  'word-to-meaning': 'What does this mean?',
  'meaning-to-word': 'Which word means this?',
  'kanji-to-meaning': 'What does this kanji mean?',
  reading: 'How is this read?',
  'grammar-gap': 'Which one fits?',
};

/** Some kanji examples are whole phrases, which need a smaller size to stay on a phone. */
const promptClass = (text: string, japanese: boolean) =>
  !japanese ? 'text-2xl text-slate-800' : text.length > 8 ? 'text-2xl text-emerald-950' : 'text-4xl text-emerald-950';

const OPTION = `w-full min-h-12 px-4 py-2 rounded-xl border text-left font-semibold flex items-center gap-3 transition-colors ${FOCUS}`;

/** Ten multiple-choice questions on one lesson, one at a time, then the result. */
export default function QuizRunner({ level, deck }: { level: LevelType; deck: Deck }) {
  const q = useQuiz(level, deck);
  const { question, chosen, choose } = q;
  const { section, lesson } = deck;
  const answered = chosen !== null;
  const right = answered && chosen === question?.correct;
  const panelRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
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

  const japanesePrompt = question?.kind !== 'meaning-to-word';
  const japaneseOptions = question?.kind === 'meaning-to-word' || question?.kind === 'reading';
  const back = { to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `Lesson ${lesson}` };

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8 flex flex-col gap-4 max-md:min-h-dvh">
      <h2 className="sr-only">{`Quiz: ${level} ${section === 'kanji' ? 'kanji' : 'vocabulary'}, Lesson ${lesson}`}</h2>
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

      {q.loading && <div className={PANEL} aria-busy="true">Loading the quiz…</div>}

      {q.failed && (
        <div className={PANEL}>
          <p className="text-lg font-bold text-red-700">Couldn't load this quiz</p>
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
              {question.prompt}
            </p>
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

          <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 md:static">
            <div className="flex items-center justify-between gap-3">
              <div role="status" className="min-w-0">
                {answered && (
                  <>
                    <p className={`flex items-center gap-1.5 font-bold ${right ? 'text-emerald-800' : 'text-red-700'}`}>
                      {right ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                      {right ? 'Correct' : 'Not quite'}
                    </p>
                    <WordLine {...question.about} />
                    {question.kind === 'reading' && (
                      <p className="text-sm text-slate-600">{question.about.meaning}</p>
                    )}
                  </>
                )}
              </div>
              {/* A kanji on its own has several readings, so there is no one sound to play. */}
              {answered && question.kind !== 'kanji-to-meaning' && (
                <SpeakButton text={wordSpeech(question.about.word, question.about.reading)} label={question.about.word} />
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
              <p className="text-lg font-bold text-slate-800">This lesson has too few {section === 'kanji' ? 'kanji' : 'words'} for a quiz</p>
            ) : (
              <Result total={q.total} missed={q.missed} toReview={q.toReview} />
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

function Result({ total, missed, toReview }: { total: number; missed: StudyCard[]; toReview: number }) {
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
                  to={itemPath({ type: isKanji(card) ? 'kanji' : 'vocab', level: card.level, lesson: card.lesson, uid: card.uid })}
                  className={`block py-2.5 px-1 rounded-lg hover:bg-slate-50 ${FOCUS}`}
                >
                  {isKanji(card) ? (
                    <WordLine word={card.kanji} reading={[...(card.onyomi ?? []), ...(card.kunyomi ?? [])].join('、')} />
                  ) : (
                    <WordLine word={card.word} reading={card.reading} />
                  )}
                  <span className="block text-sm text-slate-600">{card.meaning}</span>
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
