import { lazy, Suspense, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { loadReview } from './loadDeck';
import StudySession from './StudySession';

const BackupModal = lazy(() => import('./BackupModal'));

/** `/review`: everything due today, from every level, in one session. */
export default function ReviewPage() {
  const { level, section, lesson } = useAppStore((state) => state.lastLesson);
  const [showBackup, setShowBackup] = useState(false);
  /** Restoring a backup changes what is due, so it starts the session again. */
  const [restores, setRestores] = useState(0);

  return (
    <>
      <StudySession
        key={restores}
        load={loadReview}
        title="Review"
        back={{ to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `${level} Lesson ${lesson}` }}
        showSource
        empty={
          <>
            <p className="text-2xl font-extrabold text-slate-800">Nothing to review yet</p>
            <p className="mt-2 text-slate-600">
              Open a vocabulary or kanji lesson and press Study. The cards come back here on the day they are due.
            </p>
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
