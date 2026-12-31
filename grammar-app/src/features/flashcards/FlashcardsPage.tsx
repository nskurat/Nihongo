import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import type { LevelType } from '../../types/japanese';
import { NEW_PER_SESSION } from '../../services/progress/session';
import type { Grade } from '../../services/progress/srs';
import { Deck, deckPath, parseDeck } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import Flashcard from './Flashcard';
import { useFlashcards } from './useFlashcards';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600';
const BUTTON = `min-h-12 px-3 rounded-xl font-bold text-sm border cursor-pointer transition-colors ${FOCUS}`;
const PRIMARY = `${BUTTON} bg-emerald-700 hover:bg-emerald-800 border-emerald-700 text-white`;
const SECONDARY = `${BUTTON} bg-white hover:bg-slate-100 border-slate-300 text-slate-800`;
const LINK_BUTTON = 'inline-flex items-center justify-center';

const GRADES: Array<{ grade: Grade; label: string; key: string; className: string }> = [
  { grade: 'again', label: 'Again', key: '1', className: SECONDARY },
  { grade: 'good', label: 'Got it', key: '2', className: PRIMARY },
  { grade: 'easy', label: 'I know this', key: '3', className: SECONDARY },
];

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** `/:level/flashcards/:deck`. A deck the level doesn't have goes to its vocabulary. */
export default function FlashcardsPage() {
  const params = useParams<{ level: string; deck: string }>();
  const level = parseLevel(params.level);
  const deck = parseDeck(level, params.deck);
  if (!deck) return <Navigate to={`/${level.toLowerCase()}/vocab/1`} replace />;
  if (params.level !== level.toLowerCase()) return <Navigate to={deckPath(level, deck)} replace />;
  return <StudySession key={deckPath(level, deck)} level={level} deck={deck} />;
}

function StudySession({ level, deck }: { level: LevelType; deck: Deck }) {
  const s = useFlashcards(level, deck);
  const { item, grade, undo } = s;
  const [revealedTurn, setRevealedTurn] = useState<number | null>(null);
  const revealed = revealedTurn === s.turn;
  const panelRef = useRef<HTMLDivElement>(null);
  /** Set by every action that changes the panel, so opening the page never moves focus. */
  const moveFocus = useRef(false);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    panelRef.current?.focus();
  }, [s.turn, revealed]);

  const reveal = () => {
    moveFocus.current = true;
    setRevealedTurn(s.turn);
  };
  const act = (action: () => Promise<void> | void) => {
    moveFocus.current = true;
    void action();
  };

  const grades = s.isNew ? GRADES : GRADES.filter((g) => g.grade !== 'easy');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      // Any control with focus keeps its own keys; so does an open dialog.
      if ((e.target as Element).closest?.('a, button, input, select, textarea, dialog')) return;
      if (!revealed && e.key === ' ') {
        e.preventDefault();
        reveal();
        return;
      }
      const chosen = revealed && grades.find((g) => g.key === e.key);
      if (chosen) act(() => grade(chosen.grade));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const lessonPath = `/${level.toLowerCase()}/${deck.section}/${deck.lesson}`;
  const undoButton = s.canUndo && (
    <button
      type="button"
      onClick={() => act(undo)}
      className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer ${FOCUS}`}
    >
      <Undo2 size={16} aria-hidden="true" /> Undo
    </button>
  );
  const panel = 'flex-1 md:flex-none md:min-h-80 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col items-center justify-center text-center focus:outline-none';

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8 flex flex-col gap-4 max-md:min-h-dvh">
      <h2 className="sr-only">{`Flashcards: ${level} vocabulary, Lesson ${deck.lesson}`}</h2>
      <div className="flex items-center justify-between min-h-11">
        <Link
          to={lessonPath}
          className={`inline-flex items-center gap-1.5 min-h-11 pr-3 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-800 ${FOCUS}`}
        >
          <ArrowLeft size={18} aria-hidden="true" /> Lesson {deck.lesson}
        </Link>
        {item && (
          <p className="text-sm font-semibold text-slate-600">
            <span className="sr-only">Card </span>
            {s.position} / {s.total}
          </p>
        )}
      </div>

      {s.saveFailed && (
        <p role="alert" className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900">
          Your progress is not being saved: this browser's storage is full or blocked. You can keep studying,
          but these reviews will be lost when you close the page.
        </p>
      )}

      {s.loading && <div className={panel} aria-busy="true">Loading cards…</div>}

      {s.error && (
        <div className={panel}>
          <p className="text-lg font-bold text-red-700">Couldn't load these cards</p>
          {/* A failed chunk can only be fetched again by a reload (see SectionLayout). */}
          <button type="button" onClick={() => window.location.reload()} className={`mt-4 ${SECONDARY}`}>
            Retry
          </button>
        </div>
      )}

      {item && (
        <>
          <div ref={panelRef} tabIndex={-1} className={panel}>
            <Flashcard item={item} revealed={revealed} hasTwin={s.hasTwin} />
          </div>
          <div className="flex justify-end min-h-11">{undoButton}</div>
          <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 md:static">
            {revealed ? (
              <div className={`grid gap-2 ${grades.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {grades.map((g) => (
                  <button key={g.grade} type="button" onClick={() => act(() => grade(g.grade))} className={g.className}>
                    {g.label}
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" onClick={reveal} className={`w-full ${PRIMARY}`}>
                Show answer
              </button>
            )}
            <p className="mt-3 text-center text-xs text-slate-600 max-md:hidden">
              {revealed ? `Keys: ${grades.map((g) => `${g.key} ${g.label}`).join(', ')}` : 'Key: Space shows the answer'}
            </p>
          </div>
        </>
      )}

      {!s.loading && !s.error && !item && (
        <>
          <div ref={panelRef} tabIndex={-1} className={panel}>
            <SessionEnd {...s} />
          </div>
          <div className="flex justify-end min-h-11">{undoButton}</div>
          <div className="flex flex-col gap-2 pb-4">
            {s.newLeft > 0 && (
              <button type="button" onClick={() => act(s.startNext)} className={PRIMARY}>
                Study {plural(Math.min(NEW_PER_SESSION, s.newLeft), 'more new word')}
              </button>
            )}
            <Link to={lessonPath} className={`${LINK_BUTTON} ${SECONDARY}`}>
              Back to Lesson {deck.lesson}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function SessionEnd({
  deckSize,
  doneCount,
  dueTomorrow,
  nextDueIn,
}: Pick<ReturnType<typeof useFlashcards>, 'deckSize' | 'doneCount' | 'dueTomorrow' | 'nextDueIn'>) {
  if (deckSize === 0) return <p className="text-lg font-bold text-slate-800">This lesson has no words yet</p>;
  const next =
    nextDueIn === null ? null : nextDueIn <= 1 ? 'Next review: tomorrow.' : `Next review: in ${nextDueIn} days.`;
  return (
    <>
      <p className="text-2xl font-extrabold text-slate-800">
        {doneCount > 0 ? `${plural(doneCount, 'card')} done` : 'Nothing to review today'}
      </p>
      <p className="mt-2 text-slate-600">
        {dueTomorrow > 0 ? `${dueTomorrow} to see again tomorrow.` : next}
      </p>
    </>
  );
}
