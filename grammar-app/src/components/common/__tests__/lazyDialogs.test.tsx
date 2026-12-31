import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { renderWithRouter } from '../../../test/renderWithRouter';
import { restoreContentSource, serveFixtureContent } from '../../../test/fixtures';

// What a visitor gets when a deploy replaced the chunk their open page still points to.
vi.mock('../AiSettingsModal', () => ({
  get default(): never {
    throw new Error('Failed to fetch dynamically imported module');
  },
}));

beforeEach(() => serveFixtureContent());
afterEach(() => restoreContentSource());

it('a dialog that cannot be loaded leaves the lesson on screen and offers a reload', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  renderWithRouter(<App />, { route: '/n5/vocab/1' });
  await screen.findByText('学生');
  await userEvent.click(screen.getByRole('button', { name: /Key|Ready/ }));
  expect(await screen.findByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  expect(screen.getByText('学生')).toBeInTheDocument();
});
