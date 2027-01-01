import { ArrowRight, Layers, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDueCount } from '../../components/common/useDueCount';
import { DEFAULT_LAST_LESSON, useAppStore, type LastLesson } from '../../store/useAppStore';
import type { LevelType } from '../../types/japanese';
import { CUSTOM_QUIZ_PATH, REVIEW_PATH } from '../../utils/decks';
import { isSectionAvailable, LESSON_RANGES } from '../../utils/levels';
import { SECTIONS } from '../../utils/sections';
import { SEARCH_PATH } from '../search/searchUrl';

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
const OUTLINE = `${BUTTON} bg-white border border-slate-300 text-slate-800 hover:border-indigo-600 hover:text-indigo-700`;
const TEXT_LINK = `font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:decoration-indigo-700 rounded-sm ${FOCUS}`;

const lessonPath = ({ level, section, lesson }: LastLesson) => `/${level.toLowerCase()}/${section}/${lesson}`;

/** "N3 Vocabulary, Lesson 5". A reading page belongs to a level, not to a lesson. */
function lessonName({ level, section, lesson }: LastLesson): string {
  const label = SECTIONS.find((s) => s.id === section)?.label ?? '';
  return section === 'reading' ? `${level} ${label}` : `${level} ${label}, Lesson ${lesson}`;
}

/** `/`: what the app is, where to start or go on, and every level's sections. */
export default function HomePage() {
  const lastLesson = useAppStore((state) => state.lastLesson);
  const dueCount = useDueCount();
  const visited = lastLesson !== DEFAULT_LAST_LESSON;
  const start: LastLesson = visited ? lastLesson : { level: 'N5', section: 'grammar', lesson: 1 };

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-10 md:space-y-14 animate-fade-in">
      <section aria-labelledby="home-title" className="max-w-2xl">
        <h2 id="home-title" className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
          Learn Japanese for the JLPT, one lesson at a time
        </h2>
        <p className="mt-3 text-slate-600 leading-relaxed">
          Grammar, vocabulary and kanji for every level from N5 to N1, with flashcards and quizzes to help you
          remember them. You don’t need an account.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={lessonPath(start)} className={`${BUTTON} bg-indigo-600 text-white hover:bg-indigo-700`}>
            {visited ? `Continue ${lessonName(start)}` : 'Start with N5, Lesson 1'}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          {dueCount > 0 && (
            <Link to={REVIEW_PATH} className={OUTLINE}>
              <Layers size={16} aria-hidden="true" />
              Review {dueCount} {dueCount === 1 ? 'card' : 'cards'}
            </Link>
          )}
          <Link to={CUSTOM_QUIZ_PATH} className={OUTLINE}>
            <ListChecks size={16} aria-hidden="true" />
            Make a quiz
          </Link>
        </div>
      </section>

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
              <ul aria-label={`${id} sections`} className="grid grid-cols-2 sm:flex gap-2">
                {SECTIONS.filter((s) => isSectionAvailable(id, s.id)).map(({ id: section, label, icon: Icon }) => (
                  <li key={section}>
                    <Link
                      to={lessonPath({ level: id, section, lesson: LESSON_RANGES[id].default })}
                      aria-label={`${id} ${label}`}
                      className={`w-full flex items-center gap-2 min-h-11 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:border-indigo-600 hover:text-indigo-700 transition-colors ${FOCUS}`}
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
    </main>
  );
}
