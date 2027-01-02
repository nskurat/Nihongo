import { useLayoutEffect, useRef, type MouseEvent } from 'react';

/** Longer than the gap in a double tap, shorter than it takes to read anything new. */
export const TAP_GUARD_MS = 350;

/**
 * Practice screens swap one button for another in the same place, so the second half of a double
 * tap would press a button the learner has not seen. Spread the result on the element around such
 * buttons: pointer presses right after `shown` or `side` changes (or the page opens) do nothing.
 * The keyboard is never held up: its clicks have no click count.
 */
export function useTapGuard(shown: unknown, side: boolean) {
  const changedAt = useRef(0);
  useLayoutEffect(() => {
    changedAt.current = performance.now();
  }, [shown, side]);

  return {
    onClickCapture: (e: MouseEvent) => {
      if (e.detail === 0 || performance.now() - changedAt.current >= TAP_GUARD_MS) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
