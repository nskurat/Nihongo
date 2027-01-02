import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { startLesson, useAppStore } from '../../store/useAppStore';
import { CUSTOM_QUIZ_PATH, deckPath } from '../../utils/decks';
import { lessonName, lessonPath } from '../lessonName';
import { LINK_BUTTON, PRIMARY } from '../practiceStyles';
import { loadReview } from './loadDeck';
import StudySession from './StudySession';

const BackupModal = lazy(() => import('./BackupModal'));

/** `/review`: everything due today, from every level, in one session. */
export default function ReviewPage() {
  const last = startLesson(useAppStore((state) => state.lastLesson));
  /** The lesson to learn first cards from: the last one, or its words when it has no cards itself. */
  const first = { ...last, section: last.section === 'kanji' ? ('kanji' as const) : ('vocab' as const) };
  const [showBackup, setShowBackup] = useState(false);
  /** Restoring a backup changes what is due, so it starts the session again. */
  const [restores, setRestores] = useState(0);

  return (
    <>
      <StudySession
        key={restores}
        load={loadReview}
        title="Review"
        back={{ to: '/', label: 'Home' }}
        doneTitle="All done for today"
        next={[
          { to: lessonPath(last), label: `Continue ${lessonName(last)}` },
          { to: CUSTOM_QUIZ_PATH, label: 'Make a quiz' },
        ]}
        showSource
        empty={
          <>
            <p className="text-2xl font-extrabold text-slate-800">Nothing to review yet</p>
            <p className="mt-2 text-slate-600">
              Study the words or kanji of a lesson first. The cards come back here on the day they are due.
            </p>
            <Link to={deckPath(first.level, first)} className={`mt-5 ${LINK_BUTTON} ${PRIMARY}`}>
              Study {lessonName(first)}
            </Link>
          </>
        }
      />
      <div className="max-w-xl mx-auto px-4 pt-2 text-center">
        <button
          type="button"
          onClick={() => setShowBackup(true)}
          className="min-h-11 px-3 rounded-lg text-sm font-semibold text-slate-700 underline decoration-slate-400 underline-offset-2 hover:text-emerald-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          Back up or restore progress
        </button>
      </div>
      {showBackup && (
        <Suspense fallback={null}>
          <BackupModal onClose={() => setShowBackup(false)} onRestored={() => setRestores((n) => n + 1)} />
        </Suspense>
      )}
    </>
  );
}
