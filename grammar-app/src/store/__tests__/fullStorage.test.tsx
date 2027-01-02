import { afterEach, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { isAiCacheSaved, useAiArtifactStore } from '../useAiStore';
import { useAppStore } from '../useAppStore';

afterEach(() => vi.restoreAllMocks());

it('a full browser storage costs the saved value, not the page', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  act(() => useAppStore.getState().setLastLesson({ level: 'N5', section: 'vocab', lesson: 3 }));
  expect(useAppStore.getState().lastLesson.lesson).toBe(3);
  act(() => useAiArtifactStore.getState().put('vocab-help', 'n5-vocab-1-1', 'a note'));
  expect(isAiCacheSaved()).toBe(false);
});

it('takes in what another tab has saved', async () => {
  act(() => useAiArtifactStore.getState().put('vocab-help', 'n5-vocab-1-1', 'mine'));
  const key = 'ai-generation-cache';
  const saved = JSON.parse(localStorage.getItem(key)!) as { state: { artifacts: Record<string, object> } };
  const [[mine, entry]] = Object.entries(saved.state.artifacts);
  saved.state.artifacts[mine.replace('1-1', '1-2')] = entry;
  const newValue = JSON.stringify(saved);
  localStorage.setItem(key, newValue);
  await act(async () => void window.dispatchEvent(new StorageEvent('storage', { key, newValue })));
  expect(Object.keys(useAiArtifactStore.getState().artifacts)).toHaveLength(2);
});
