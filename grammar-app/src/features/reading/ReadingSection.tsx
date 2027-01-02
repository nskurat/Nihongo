import { useRef } from 'react';
import { BookOpenCheck, Compass, History } from 'lucide-react';
import { LevelType } from '../../types/japanese';
import { useReadingStudio } from './useReadingStudio';
import GeneratorPanel from './GeneratorPanel';
import PassageReader from './PassageReader';
import StoryLibrary from './StoryLibrary';
import StoryModal from './StoryModal';
import { useScrollRestore } from '../useScrollRestore';
import { getStoredApiKey } from '../../services/ai/registry';
import { useAiUiStore } from '../../store/useAiStore';
import { rovingIndex } from '../../utils/rovingFocus';
import type { ReadingView } from '../../services/ai/readingSession';

const TABS: { id: ReadingView; label: string; icon: typeof Compass }[] = [
  { id: 'studio', label: 'New story', icon: Compass },
  { id: 'library', label: 'Saved stories', icon: History },
];
const tabId = (view: ReadingView) => `reading-tab-${view}`;
const panelId = (view: ReadingView) => `reading-panel-${view}`;

interface ReadingSectionProps {
  activeLevel?: LevelType;
}

/** Reading Practice: a new story, or the saved ones. */
export default function ReadingSection({ activeLevel = 'N4' }: ReadingSectionProps) {
  const studio = useReadingStudio(activeLevel);
  // Read again when the settings close, which is when a key may have been saved.
  const { setShowKeyModal } = useAiUiStore();
  const hasKey = !studio.activeProvider.requiresKey || !!getStoredApiKey(studio.activeProvider.id);
  const { activeTab, setActiveTab, savedHistory, modalStory, contentError } = studio;
  useScrollRestore(true, { scrollTopOnPush: true });
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fade-in">
      {/* Top Workspace Header & Tab Selector */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 md:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 shrink-0 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600">
            <BookOpenCheck size={26} />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Reading Practice</h2>
            <p className="text-sm text-slate-600">Short {activeLevel} stories with questions, written by AI</p>
          </div>
        </div>

        {/* Tab Switcher: a WAI-ARIA tablist (arrows / Home / End move between tabs) */}
        <div
          role="tablist"
          aria-label="Reading views"
          className="flex items-center bg-slate-100 p-1.5 rounded-xl border border-slate-200 w-full sm:w-auto"
        >
          {TABS.map((tab, i) => {
            const selected = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                id={tabId(tab.id)}
                aria-selected={selected}
                aria-controls={panelId(tab.id)}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  const next = rovingIndex(e.key, i, TABS.length);
                  if (next === null) return;
                  e.preventDefault();
                  setActiveTab(TABS[next].id);
                  tabRefs.current[next]?.focus();
                }}
                className={`flex-1 sm:flex-initial px-5 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 relative cursor-pointer ${
                  selected ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TabIcon size={14} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.id === 'library' && savedHistory.length > 0 && (
                  <span className="px-1.5 py-0.2 bg-indigo-100 text-indigo-700 text-[10px] font-extrabold rounded-full">
                    {savedHistory.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: NEW STORY */}
      {/* ========================================================================= */}
      {activeTab === 'studio' && (
        <div role="tabpanel" id={panelId('studio')} aria-labelledby={tabId('studio')} className="space-y-6">
          {contentError && (
            <div role="alert" className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              Couldn't load the {activeLevel} lessons, so passages can't target a lesson right now. General
              passages still work.
            </div>
          )}
          {!hasKey && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-slate-800">
                Reading Practice writes a short story at your level, with questions. It needs your own AI key, and your
                provider may charge you.
              </p>
              <button
                type="button"
                onClick={() => setShowKeyModal(true)}
                className="shrink-0 min-h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer"
              >
                Set up AI
              </button>
            </div>
          )}
          <GeneratorPanel studio={studio} />
          <PassageReader studio={studio} />
        </div>
      )}

      {activeTab === 'library' && (
        <div role="tabpanel" id={panelId('library')} aria-labelledby={tabId('library')}>
          <StoryLibrary studio={studio} />
        </div>
      )}

      {modalStory && <StoryModal studio={studio} />}
    </main>
  );
}
