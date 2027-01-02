import { ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NEW_PER_SESSION } from '../../services/progress/session';
import type { Grade } from '../../services/progress/srs';
import { FOCUS, LINK_BUTTON, PANEL, plural, PRIMARY, SECONDARY } from '../practiceStyles';
import { useScrollRestore } from '../useScrollRestore';
import { useTapGuard } from '../useTapGuard';
import Flashcard from './Flashcard';
import type { StudyDeck } from './loadDeck';
import { useFlashcards } from './useFlashcards';

const GRADES: Array<{ grade: Grade; label: string; key: string; className: string }> = [
  { grade: 'again', label: 'Again', key: '1', className: SECONDARY },
  { grade: 'good', label: 'Got it', key: '2', className: PRIMARY },
  { grade: 'easy', label: 'I know this', key: '3', className: SECONDARY },
];

interface StudySessionProps {
  /** Loads the cards; must keep its identity between renders. */
  load: () => Promise<StudyDeck>;
  /** The page's heading, for screen readers. */
  title: string;
  /** The lesson to go back to. */
  back: { to: string; label: string };
  /** Name each card's level and lesson, for sessions that mix them. */
  showSource?: boolean;
  /** Shown when the deck has no cards and nothing in it was ever studied. */
  empty: ReactNode;
  /** Heading once every card is answered; the number of cards unless given. */
  doneTitle?: string;
  /** Where to go from the end, before the way back. The first is the main button when no new cards are left. */
  next?: Array<{ to: string; label: string }>;
}

/** The flashcard screen: one card at a time, then a summary. Mount it once per deck. */
export default function StudySession({ load, title, back, showSource = false, empty, doneTitle, next = [] }: StudySessionProps) {
  const s = useFlashcards(load);
  useScrollRestore(true, { scrollTopOnPush: true });
  const { item, grade, undo } = s;
  const [revealedTurn, setRevealedTurn] = useState<number | null>(null);
  const revealed = revealedTurn === s.turn;
  const guard = useTapGuard(s.loading ? null : s.turn, revealed);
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

  const isEmpty = s.deckSize === 0 && s.nextDueIn === null;
  const grades = s.isNew ? GRADES : GRADES.filter((g) => g.grade !== 'easy');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      // Any control with focus keeps its own keys, and an open dialog keeps them all.
      if ((e.target as Element).closest?.('a, button, input, select, textarea')) return;
      if (document.querySelector('dialog[open]')) return;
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

  const undoButton = s.canUndo && (
    <button
      type="button"
      onClick={() => act(undo)}
      className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer ${FOCUS}`}
    >
      <Undo2 size={16} aria-hidden="true" /> Undo
    </button>
  );

  return (
    <main className="max-w-xl mx-auto w-full p-4 md:py-8 flex flex-col gap-4 max-md:min-h-dvh">
      <h2 className="sr-only">{title}</h2>
      <div className="flex items-center justify-between min-h-11">
        <Link
          to={back.to}
          className={`inline-flex items-center gap-1.5 min-h-11 pr-3 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-800 ${FOCUS}`}
        >
          <ArrowLeft size={18} aria-hidden="true" /> {back.label}
        </Link>
        {item && (
          <p className="text-sm font-semibold text-slate-600">
            <span className="sr-only">Card </span>
            {s.position} / {s.total}
          </p>
        )}
      </div>

      {item && (
        <div aria-hidden="true" className="h-1 rounded-full bg-slate-200 overflow-hidden">
          <div className="h-full bg-emerald-700 transition-[width]" style={{ width: `${(s.doneCount / s.total) * 100}%` }} />
        </div>
      )}

      {s.saveFailed && (
        <p role="alert" className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900">
          Your progress is not being saved: this browser's storage is full or blocked. You can keep studying,
          but these reviews will be lost when you close the page.
        </p>
      )}

      {s.loading && <div className={PANEL} aria-busy="true">Loading cards…</div>}

      {s.error && (
        <div className={PANEL}>
          <p className="text-lg font-bold text-red-700">Couldn't load these cards</p>
          {/* A failed chunk can only be fetched again by a reload (see SectionLayout). */}
          <button type="button" onClick={() => window.location.reload()} className={`mt-4 ${SECONDARY}`}>
            Retry
          </button>
        </div>
      )}

      {item && (
        <>
          <div ref={panelRef} tabIndex={-1} className={PANEL}>
            <Flashcard item={item} revealed={revealed} hasTwin={s.hasTwin} showSource={showSource} />
          </div>
          <div className="flex justify-end min-h-11">{undoButton}</div>
          <div {...guard} className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 md:static">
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
          <div {...guard} ref={panelRef} tabIndex={-1} className={PANEL}>
            {isEmpty ? empty : <SessionEnd {...s} title={doneTitle} />}
          </div>
          <div className="flex justify-end min-h-11">{undoButton}</div>
          <div {...guard} className="flex flex-col gap-2 pb-4">
            {s.newLeft > 0 && (
              <button type="button" onClick={() => act(s.startNext)} className={PRIMARY}>
                Study {plural(Math.min(NEW_PER_SESSION, s.newLeft), 'more new card')}
              </button>
            )}
            {!isEmpty &&
              next.map(({ to, label }, i) => (
                <Link key={to} to={to} className={`${LINK_BUTTON} ${i === 0 && s.newLeft === 0 ? PRIMARY : SECONDARY}`}>
                  {label}
                </Link>
              ))}
            <Link to={back.to} className={`${LINK_BUTTON} ${SECONDARY}`}>
              Back to {back.label}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function SessionEnd({
  title,
  doneCount,
  dueTomorrow,
  nextDueIn,
}: Pick<ReturnType<typeof useFlashcards>, 'doneCount' | 'dueTomorrow' | 'nextDueIn'> & { title?: string }) {
  const next =
    nextDueIn === null ? null : nextDueIn <= 1 ? 'Next review: tomorrow.' : `Next review: in ${nextDueIn} days.`;
  return (
    <>
      <p className="text-2xl font-extrabold text-slate-800">
        {doneCount === 0 ? 'Nothing to review today' : (title ?? `${plural(doneCount, 'card')} done`)}
      </p>
      {title && doneCount > 0 && <p className="mt-2 text-slate-600">{plural(doneCount, 'card')} done</p>}
      <p className="mt-2 text-slate-600">
        {dueTomorrow > 0 ? `${dueTomorrow} to see again tomorrow.` : next}
      </p>
    </>
  );
}
