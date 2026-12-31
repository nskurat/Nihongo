import { useAppStore } from '../../store/useAppStore';
import { loadReview } from './loadDeck';
import StudySession from './StudySession';

/** `/review`: everything due today, from every level, in one session. */
export default function ReviewPage() {
  const { level, section, lesson } = useAppStore((state) => state.lastLesson);
  return (
    <StudySession
      load={loadReview}
      title="Review"
      back={{ to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `${level} Lesson ${lesson}` }}
      showSource
      empty={
        <>
          <p className="text-2xl font-extrabold text-slate-800">Nothing to review yet</p>
          <p className="mt-2 text-slate-600">
            Open a vocabulary lesson and press Study. The words come back here on the day they are due.
          </p>
        </>
      }
    />
  );
}
