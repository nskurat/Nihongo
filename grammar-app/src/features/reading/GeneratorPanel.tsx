import { Sparkles, Loader2, AlertCircle, History, BookOpen } from 'lucide-react';
import { PRESET_TOPICS } from './useReadingStudio';
import { ReadingStudio } from './useReadingStudio';

/** What the new story is about, the button that writes it, and the no-story-yet state. */
export default function GeneratorPanel({ studio }: { studio: ReadingStudio }) {
  const {
    activeLevel,
    setActiveTab,
    selectedLesson,
    setSelectedLesson,
    selectedTopic,
    setSelectedTopic,
    customTopic,
    setCustomTopic,
    hydrated,
    generatingLevel,
    totalLessons,
    activeProvider,
    readingData,
    loading,
    generatingHere,
    levelError,
    levelLibraryCount,
    handleGenerate,
  } = studio;

  return (
    <>
      {/* Generator Controls Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 md:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-600" />
            New {activeLevel} story
          </h3>
          <div className="text-sm text-slate-600">
            With <span className="font-semibold text-slate-700">{activeProvider.name}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Lesson Scope Selector */}
          <div>
            <label htmlFor="reading-lesson-scope" className="block text-sm font-bold text-slate-800 mb-1.5">
              Lesson to practise
            </label>
            <select
              id="reading-lesson-scope"
              value={selectedLesson}
              onChange={(e) => setSelectedLesson(e.target.value)}
              className="w-full min-h-11 text-base md:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All of {activeLevel}</option>
              {totalLessons.map((l) => (
                <option key={l} value={l}>
                  Lesson {l}
                </option>
              ))}
            </select>
            <p className="text-sm text-slate-600 mt-1">
              Choose a lesson to see its grammar and words in the story.
            </p>
          </div>

          {/* Topic Selector */}
          <div>
            <label htmlFor="reading-topic" className="block text-sm font-bold text-slate-800 mb-1.5">
              Topic
            </label>
            <select
              id="reading-topic"
              value={selectedTopic}
              onChange={(e) => {
                setSelectedTopic(e.target.value);
                setCustomTopic('');
              }}
              className="w-full min-h-11 text-base md:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {PRESET_TOPICS.map((t) => (
                <option key={t.id} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Topic Input */}
        <div>
          <label htmlFor="reading-custom-topic" className="block text-sm font-bold text-slate-800 mb-1.5">
            Or your own topic (optional)
          </label>
          <input
            id="reading-custom-topic"
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="For example: adopting a cat in Tokyo"
            className="w-full min-h-11 text-base md:text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Error Banner */}
        {levelError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5 animate-fade-in">
            <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold block">Couldn’t write the story</span>
              {levelError}
            </div>
          </div>
        )}

        {/* Generate Action Button */}
        <div className="pt-2 flex justify-end">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>
              {generatingHere
                ? 'Writing the story and 5 questions…'
                : loading
                ? `Writing an ${generatingLevel} story…`
                : `Write an ${activeLevel} story`}
            </span>
          </button>
        </div>
      </div>

      {/* Announces async generation results to screen readers */}
      <p className="sr-only" role="status" aria-live="polite">
        {generatingHere ? `Writing an ${activeLevel} story` : readingData ? `${activeLevel} story ready` : ''}
      </p>

      {/* Empty state: this level has no current passage yet */}
      {!readingData && hydrated && !generatingHere && (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 md:p-10 text-center space-y-4 animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto">
            <BookOpen size={28} />
          </div>
          <div>
            <h4 className="text-base font-bold text-slate-800">No {activeLevel} story yet</h4>
            <p className="text-sm text-slate-600 max-w-md mx-auto mt-1">
              Press <span className="font-semibold">Write an {activeLevel} story</span> to get one
              {' '}(this calls {activeProvider.name} with your API key){levelLibraryCount > 0 ? ', or reopen a saved one.' : '.'}
            </p>
          </div>
          {levelLibraryCount > 0 && (
            <button
              onClick={() => setActiveTab('library')}
              className="px-5 py-2.5 min-h-10 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white font-bold text-xs rounded-xl border border-indigo-200 hover:border-indigo-600 transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <History size={14} />
              <span>
                Open saved {activeLevel} stories ({levelLibraryCount})
              </span>
            </button>
          )}
        </div>
      )}
    </>
  );
}
