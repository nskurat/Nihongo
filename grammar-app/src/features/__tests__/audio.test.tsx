import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { axeViolations } from '../../test/axe';
import { restoreContentSource, serveFixtureContent } from '../../test/fixtures';
import { mockSpeech } from '../../test/mockSpeech';
import { renderWithRouter } from '../../test/renderWithRouter';

beforeEach(() => serveFixtureContent());
afterEach(() => {
  restoreContentSource();
  vi.unstubAllGlobals();
});

describe('audio buttons', () => {
  it('speaks the reading, shows Stop while playing and resets at the end', async () => {
    const { spoken } = mockSpeech();
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/vocab/1' });

    await user.click(await screen.findByRole('button', { name: 'Play audio: 学生' }));
    expect(spoken.map((u) => u.text)).toEqual(['がくせい']);
    expect(screen.getByRole('button', { name: 'Stop audio: 学生' })).toBeInTheDocument();

    act(() => spoken[0].onend?.({} as SpeechSynthesisEvent));
    expect(screen.getByRole('button', { name: 'Play audio: 学生' })).toBeInTheDocument();
  });

  it('a second word replaces the first, whose late end event is ignored', async () => {
    const { spoken } = mockSpeech();
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/vocab/1' });

    await user.click(await screen.findByRole('button', { name: 'Play audio: 学生' }));
    await user.click(screen.getByRole('button', { name: 'Play audio: 先生' }));
    // Not in the same tick as the cancel: Chrome would drop it.
    expect(spoken).toHaveLength(1);
    await waitFor(() => expect(spoken.map((u) => u.text)).toEqual(['がくせい', 'せんせい']));
    act(() => spoken[0].onend?.({} as SpeechSynthesisEvent));
    expect(screen.getByRole('button', { name: 'Stop audio: 先生' })).toBeInTheDocument();
  });

  it('stops when the learner leaves the lesson', async () => {
    const { cancel } = mockSpeech();
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await user.click(await screen.findByRole('button', { name: 'Play audio: 学生' }));
    cancel.mockClear();
    await user.click(screen.getByRole('button', { name: 'Kanji' }));
    await screen.findByRole('button', { name: 'Play audio: 日本' });
    expect(cancel).toHaveBeenCalled();
  });

  it.each(['/n5/vocab/1', '/n5/kanji/1'])('%s with audio has no axe violations', async (route) => {
    mockSpeech();
    renderWithRouter(<App />, { route });
    await screen.findAllByRole('button', { name: /^Play audio/ });
    expect(await axeViolations()).toEqual([]);
  });

  it('is hidden when the browser has no speech support', async () => {
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await screen.findByText('学生');
    expect(screen.queryByRole('button', { name: /audio/ })).not.toBeInTheDocument();
  });
});
