import { ArrowRight, ChevronRight, Layers, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProgress, type ProgressCode } from '../../components/common/useProgress';
import { DEFAULT_LAST_LESSON, startLesson, useAppStore, type LastLesson } from '../../store/useAppStore';
import type { LevelType } from '../../types/japanese';
import { CUSTOM_QUIZ_PATH, deckPath, REVIEW_PATH } from '../../utils/decks';
import { isSectionAvailable, LESSON_RANGES } from '../../utils/levels';
import { SECTIONS } from '../../utils/sections';
import { lessonName, lessonPath } from '../lessonName';
import { plural } from '../practiceStyles';
import { SEARCH_PATH } from '../search/searchUrl';
import { useScrollRestore } from '../useScrollRestore';

const LEVELS: ReadonlyArray<{ id: LevelType; about: string }> = [
  { id: 'N5', about: 'First words and sentences. Learn to read hiragana and katakana before you start.' },
  { id: 'N4', about: 'Everyday conversations and simple texts.' },
  { id: 'N3', about: 'The step from basic to natural Japanese.' },
  { id: 'N2', about: 'News, work and general topics.' },
  { id: 'N1', about: 'Complex texts and abstract ideas.' },
];

const STEPS = [
  { name: 'Read a lesson', text: 'Each one has grammar with examples, words and kanji.' },
  { name: 'Press Study', text: 'Vocabulary and kanji lessons have flashcards, ten new ones at a time.' },
  { name: 'Come back to Review', text: 'Each card returns on the day it is due, a little later every time you know it.' },
  { name: 'Take a quiz', text: 'Press Quiz in a lesson, or make your own from any lessons and levels.' },
];

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2';
const BUTTON = `inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2 rounded-lg font-bold text-sm transition-colors ${FOCUS}`;
const SOLID = `${BUTTON} bg-indigo-600 text-white hover:bg-indigo-700`;
const OUTLINE = `${BUTTON} bg-white border border-slate-300 text-slate-800 hover:border-indigo-600 hover:text-indigo-700`;
const TEXT_LINK = `font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:decoration-indigo-700 rounded-sm ${FOCUS}`;

/** What is due, or else when the next card is. */
const readReview = async ({ progressRepository, dueUids, nextDue, dayNumber }: ProgressCode) => {
  const progress = await progressRepository.getAll();
  const today = dayNumber(new Date());
  const next = nextDue(Object.keys(progress), progress);
  return { due: dueUids(progress, today).length, nextDueIn: next === null ? null : next - today };
};

/** `/`: for a new visitor what the app is and where to start, later what to do today; then every level's sections. */
export default function HomePage() {
  const lastLesson = useAppStore((state) => state.lastLesson);
  const review = useProgress(readReview);
  const visited = lastLesson !== DEFAULT_LAST_LESSON;
  useScrollRestore(true, { scrollTopOnPush: true });

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-12 space-y-8 md:space-y-14 animate-fade-in">
      {visited ? <Today last={lastLesson} review={review} /> : <Welcome due={review?.due ?? 0} />}

      <section aria-labelledby="home-levels">
        <h3 id="home-levels" className="text-xl font-bold text-slate-900">Choose a level</h3>
        <p className="mt-1 text-sm text-slate-600">N5 is the easiest and N1 the hardest.</p>
        <ul className="mt-4 bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-200">
          {LEVELS.map(({ id, about }) => (
            <li key={id} className="p-4 md:px-6 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
              <div className="flex gap-4 lg:flex-1">
                <h4 className="w-10 shrink-0 text-2xl leading-7 font-extrabold text-indigo-700">{id}</h4>
                <div>
                  <p className="text-slate-800">{about}</p>
                  <p className="text-sm text-slate-500">{LESSON_RANGES[id].max} lessons</p>
                </div>
              </div>
              <ul aria-label={`${id} sections`} className="grid grid-cols-2 min-[380px]:grid-cols-4 sm:flex gap-2">
                {SECTIONS.filter((s) => isSectionAvailable(id, s.id)).map(({ id: section, label, icon: Icon }) => (
                  <li key={section}>
                    <Link
                      to={lessonPath({ level: id, section, lesson: LESSON_RANGES[id].default })}
                      aria-label={`${id} ${label}`}
                      className={`w-full flex items-center gap-2 min-h-11 px-3 min-[380px]:max-sm:flex-col min-[380px]:max-sm:justify-center min-[380px]:max-sm:gap-1 min-[380px]:max-sm:min-h-14 min-[380px]:max-sm:px-1 min-[380px]:max-sm:text-xs rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:border-indigo-600 hover:text-indigo-700 transition-colors ${FOCUS}`}
                    >
                      <Icon size={16} aria-hidden="true" className="shrink-0 text-indigo-600" />
                      {section === 'reading' ? 'Reading' : label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {visited ? (
        <details className="group">
          <summary className={`inline-flex items-center gap-1.5 min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-slate-800 hover:text-indigo-700 rounded-lg ${FOCUS}`}>
            <ChevronRight size={18} aria-hidden="true" className="transition-transform group-open:rotate-90" />
            How to study, and good to know
          </summary>
          <div className="mt-4"><Guide /></div>
        </details>
      ) : (
        <Guide />
      )}
    </main>
  );
}

/** A new visitor's first screen. Cards can be due already, from a restored backup. */
function Welcome({ due }: { due: number }) {
  return (
    <section aria-labelledby="home-title" className="max-w-2xl">
      <h2 id="home-title" className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
        Learn Japanese for the JLPT, one lesson at a time
      </h2>
      <p className="mt-3 text-slate-600 leading-relaxed">
        Grammar, vocabulary and kanji for every level from N5 to N1, with flashcards and quizzes to help you
        remember them. You don’t need an account.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link to={lessonPath(startLesson(DEFAULT_LAST_LESSON))} className={SOLID}>
          Start with N5, Lesson 1
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {due > 0 && (
          <Link to={REVIEW_PATH} className={OUTLINE}>
            <Layers size={16} aria-hidden="true" />
            Review {plural(due, 'card')}
          </Link>
        )}
        <Link to={CUSTOM_QUIZ_PATH} className={`${TEXT_LINK} py-2.5`}>Make a quiz</Link>
      </div>
    </section>
  );
}

interface TodayProps {
  last: LastLesson;
  /** null while it is being read. */
  review: { due: number; nextDueIn: number | null } | null;
}

/** What to do now: the due cards first, then the lesson that was open last. */
function Today({ last, review }: TodayProps) {
  const due = review?.due ?? 0;
  const deck = last.section === 'vocab' || last.section === 'kanji' ? { section: last.section, lesson: last.lesson } : null;
  return (
    <section aria-labelledby="home-title">
      <h2 id="home-title" className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Today</h2>
      <div className="mt-4 bg-white rounded-xl border border-slate-200 shadow-sm grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4 md:p-6 flex flex-col gap-3">
          <div>
            <p className="text-sm text-slate-600">Review</p>
            {/* The line keeps its height while the number is read. */}
            <p className="text-lg font-bold text-slate-900 min-h-7">
              {review && (due > 0 ? `${plural(due, 'card')} due` : 'Nothing due today')}
            </p>
          </div>
          {due > 0 ? (
            <Link to={REVIEW_PATH} className={`${SOLID} mt-auto md:self-start`}>
              Start review <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <p className="text-slate-600 md:min-h-11">{review && nextReview(review.nextDueIn)}</p>
          )}
        </div>
        <div className="p-4 md:p-6 flex flex-col gap-3">
          <div>
            <p className="text-sm text-slate-600">Where you were</p>
            <p className="text-lg font-bold text-slate-900">{lessonName(last)}</p>
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <Link
              to={lessonPath(last)}
              aria-label={`Continue ${lessonName(last)}`}
              className={`${due > 0 ? OUTLINE : SOLID} max-md:flex-1`}
            >
              Continue
            </Link>
            {deck && (
              <Link to={deckPath(last.level, deck)} className={`${OUTLINE} max-md:flex-1 max-md:px-3 whitespace-nowrap`}>
                Study {deck.section === 'kanji' ? 'kanji' : 'words'}
              </Link>
            )}
          </div>
        </div>
      </div>
      <Link to={CUSTOM_QUIZ_PATH} className={`${TEXT_LINK} mt-2 inline-flex items-center gap-1.5 min-h-11`}>
        <ListChecks size={16} aria-hidden="true" /> Make a quiz
      </Link>
    </section>
  );
}

function nextReview(days: number | null): string {
  if (days === null) return 'Cards you study come back here when it is time to see them again.';
  return days <= 1 ? 'Next review: tomorrow.' : `Next review: in ${days} days.`;
}

function Guide() {
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <section aria-labelledby="home-steps">
        <h3 id="home-steps" className="text-xl font-bold text-slate-900">How to study</h3>
        <ol className="mt-4 space-y-4">
          {STEPS.map(({ name, text }, i) => (
            <li key={name} className="flex gap-4">
              <span aria-hidden="true" className="w-5 shrink-0 text-lg leading-6 font-extrabold text-indigo-700">{i + 1}</span>
              <div>
                <p className="font-bold text-slate-800">{name}</p>
                <p className="text-slate-600">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="home-more">
        <h3 id="home-more" className="text-xl font-bold text-slate-900">Good to know</h3>
        <ul className="mt-4 space-y-4 text-slate-600">
          <li>
            <Link to={SEARCH_PATH} className={TEXT_LINK}>Search</Link> finds words, kanji and grammar points from every
            level. Type in Japanese, rōmaji or English.
          </li>
          <li>
            Reading Practice and the AI explanations need your own AI key, and your AI provider may charge you for
            them. Everything else is free.
          </li>
          <li>
            Your progress is saved only in this browser. You can back it up to a file from{' '}
            <Link to={REVIEW_PATH} className={TEXT_LINK}>Review</Link>.
          </li>
        </ul>
      </section>
    </div>
  );
}
