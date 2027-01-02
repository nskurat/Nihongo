import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/**
 * localStorage for zustand's `persist` that never throws: a full or blocked browser storage must
 * cost the saved value, not the page. `onWrite` hears whether each save worked.
 */
export function safeJsonStorage<T>(onWrite: (saved: boolean) => void = () => {}) {
  const storage: StateStorage = {
    getItem: (name) => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        window.localStorage.setItem(name, value);
        onWrite(true);
      } catch (e) {
        console.warn(`Could not save ${name}`, e);
        onWrite(false);
      }
    },
    removeItem: (name) => {
      try {
        window.localStorage.removeItem(name);
      } catch {
        // Nothing was saved there either.
      }
    },
  };
  return createJSONStorage<T>(() => storage);
}
