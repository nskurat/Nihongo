import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ArtifactCache, ArtifactData, ArtifactKind, putArtifact } from '../services/ai/artifactCache';
import { AiError, isMissingKey, toAiError } from '../services/ai/errors';
import type { LevelType } from '../types/japanese';
import { safeJsonStorage } from '../utils/safeStorage';
import { migrateAiCache } from './aiCacheMigration';

/**
 * Everything AI has generated for study items, persisted so a paid-for result is never
 * requested twice. One map for every kind (see services/ai/artifactCache.ts), capped by
 * entry count and size, least-recently-generated evicted first.
 */
interface AiArtifactState {
  artifacts: ArtifactCache;
  put: <K extends ArtifactKind>(kind: K, uid: string, data: ArtifactData[K]) => void;
}

const CACHE_KEY = 'ai-generation-cache';

let lastSaveWorked = true;
/** Whether the newest result is saved, or only kept until the page closes (storage full or blocked). */
export const isAiCacheSaved = (): boolean => lastSaveWorked;

export const useAiArtifactStore = create<AiArtifactState>()(
  persist(
    (set) => ({
      artifacts: {},
      put: (kind, uid, data) => set((state) => ({ artifacts: putArtifact(state.artifacts, kind, uid, data, Date.now()) })),
    }),
    {
      // Same key as before: v7 data (four maps) migrates in place, nothing lost.
      name: CACHE_KEY,
      storage: safeJsonStorage((saved) => {
        lastSaveWorked = saved;
      }),
      // v1–v3 keyed by ids that collided across levels or were renumbered (start empty);
      // v4–v7 survive minus uids later content changes reassigned (aiCacheMigration.ts);
      // v8 replaces the four per-feature maps with one artifact map; v9 and v10 rename
      // vocab notes whose uids moved (core expressions; near-repeat merges); v11 moves every
      // N5 artifact to its uid in the restructured N5 lessons; v12 and v13 do the same for N4 and N3;
      // v14 follows one merged N5 word.
      version: 14,
      partialize: (state) => ({ artifacts: state.artifacts }),
      migrate: (persisted, version) => migrateAiCache(persisted, version) as unknown as AiArtifactState,
    }
  )
);

// Each tab writes its whole map, so it first has to take in what another tab has added.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CACHE_KEY && e.newValue) void useAiArtifactStore.persist.rehydrate();
  });
}

/** Ephemeral AI UI state: request status per artifact, the key modal, the last error. */
interface AiUiState {
  /** artifactKey → a request is in flight. */
  pending: Record<string, boolean>;
  /** artifactKey → the last failure (cleared when a retry starts). */
  errors: Record<string, AiError>;
  showKeyModal: boolean;
  apiError: string;
  /**
   * The passage being made. Kept here, not in the page: it goes on when the learner leaves, and
   * coming back must not offer to pay for a second one.
   */
  generatingReading: LevelType | null;
  /** Why the last passage failed, or was not saved, and for which level. */
  readingError: { level: LevelType; message: string } | null;
  /** Goes up when a passage has been saved, so a page opened meanwhile loads it. */
  readingsSaved: number;

  setReadingRun: (run: Partial<Pick<AiUiState, 'generatingReading' | 'readingError' | 'readingsSaved'>>) => void;
  setPending: (key: string, pending: boolean) => void;
  setError: (key: string, error: AiError | null) => void;
  setShowKeyModal: (show: boolean) => void;
  setApiError: (error: string) => void;
  /** A missing key opens AI settings; anything else is remembered for the settings modal. */
  handleApiError: (error: unknown) => void;
}

export const useAiUiStore = create<AiUiState>((set) => ({
  pending: {},
  errors: {},
  showKeyModal: false,
  apiError: '',
  generatingReading: null,
  readingError: null,
  readingsSaved: 0,

  setReadingRun: (run) => set(run),
  setPending: (key, pending) => set((state) => ({ pending: { ...state.pending, [key]: pending } })),
  setError: (key, error) =>
    set((state) => {
      const errors = { ...state.errors };
      if (error) errors[key] = error;
      else delete errors[key];
      return { errors };
    }),
  setShowKeyModal: (show) => set({ showKeyModal: show }),
  setApiError: (error) => set({ apiError: error }),

  handleApiError: (error: unknown) => {
    if (isMissingKey(error)) {
      set({ showKeyModal: true, apiError: '' });
    } else {
      set({ apiError: toAiError(error).message });
      console.error('AI Error:', error);
    }
  },
}));
