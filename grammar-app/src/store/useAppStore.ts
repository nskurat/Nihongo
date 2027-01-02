import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeJsonStorage } from '../utils/safeStorage';
import type { LevelType, SectionType } from '../types/japanese';

export interface LastLesson {
  level: LevelType;
  section: SectionType;
  lesson: number;
}

interface AppState {
  showTranslations: boolean;
  /**
   * The lesson visited last. Its level is the search ranking level and the header badge on
   * /search; leaving search with no in-app history returns here.
   */
  lastLesson: LastLesson;

  // Actions
  setShowTranslations: (show: boolean) => void;
  setLastLesson: (last: LastLesson) => void;
}

export const DEFAULT_LAST_LESSON: LastLesson = { level: 'N3', section: 'grammar', lesson: 1 };

const FIRST_LESSON: LastLesson = { level: 'N5', section: 'grammar', lesson: 1 };

/** Where to go from a page outside the lessons: the last lesson, or the very first for a new visitor. */
export const startLesson = (last: LastLesson): LastLesson => (last === DEFAULT_LAST_LESSON ? FIRST_LESSON : last);

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      showTranslations: true,
      lastLesson: DEFAULT_LAST_LESSON,

      setShowTranslations: (show: boolean) => set({ showTranslations: show }),
      setLastLesson: (last: LastLesson) => set({ lastLesson: last }),
    }),
    {
      name: 'app-ui-storage', // unique name
      storage: safeJsonStorage(),
      partialize: (state) => ({
        showTranslations: state.showTranslations,
        // Left out until a lesson is opened, or a reload would take the default for a visited lesson.
        lastLesson: state.lastLesson === DEFAULT_LAST_LESSON ? undefined : state.lastLesson,
      }),
      // A missing key keeps the default, also when it is there but undefined.
      merge: (saved, state) => {
        const { showTranslations, lastLesson } = (saved ?? {}) as Partial<AppState>;
        return {
          ...state,
          showTranslations: showTranslations ?? state.showTranslations,
          lastLesson: lastLesson ?? state.lastLesson,
        };
      },
    }
  )
);
