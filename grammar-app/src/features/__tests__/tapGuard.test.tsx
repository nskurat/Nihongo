import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import App from '../../App';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../services/progress/ProgressStore';
import { restoreContentSource, serveFixtureContent } from '../../test/fixtures';
import { renderWithRouter } from '../../test/renderWithRouter';
import { TAP_GUARD_MS, useTapGuard } from '../useTapGuard';

/** Each press shows the next number, in the same place. */
function Counter() {
  const [n, setN] = useState(0);
  return (
    <div {...useTapGuard(n, false)}>
      <button onClick={() => setN(n + 1)}>{n}</button>
    </div>
  );
}

describe('useTapGuard', () => {
  let now = 0;
  beforeEach(() => {
    now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  const press = (detail: number) => fireEvent.click(screen.getByRole('button'), { detail });

  it('ignores a pointer press right after a change, and takes the next one', () => {
    render(<Counter />);
    now += TAP_GUARD_MS;
    press(1);
    now += TAP_GUARD_MS - 1;
    press(2);
    expect(screen.getByRole('button')).toHaveTextContent('1');
    now += 1;
    press(1);
    expect(screen.getByRole('button')).toHaveTextContent('2');
  });

  it('never holds up the keyboard', () => {
    render(<Counter />);
    press(0);
    press(0);
    expect(screen.getByRole('button')).toHaveTextContent('2');
  });
});

describe('a double tap on "Show answer"', () => {
  beforeEach(() => {
    serveFixtureContent();
    setProgressStore(new LocalStorageProgressStore());
  });
  afterEach(() => restoreContentSource());

  it('shows the answer and grades nothing', async () => {
    renderWithRouter(<App />, { route: '/n5/flashcards/vocab-1' });
    const show = await screen.findByRole('button', { name: 'Show answer' });
    await new Promise((resolve) => setTimeout(resolve, TAP_GUARD_MS));
    await userEvent.click(show);
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.getByRole('button', { name: 'Got it' })).toBeInTheDocument();
    expect(await progressRepository.getAll()).toEqual({});
  });
});
