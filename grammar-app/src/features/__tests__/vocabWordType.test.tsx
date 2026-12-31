import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import App from '../../App';
import { axeViolations } from '../../test/axe';
import { restoreContentSource, serveFixtureContent } from '../../test/fixtures';
import { renderWithRouter } from '../../test/renderWithRouter';

beforeEach(() => serveFixtureContent());
afterEach(() => restoreContentSource());

describe('word type on vocab cards', () => {
  it('shows the type, and nothing for a row without one', async () => {
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    expect(await screen.findAllByText('Noun')).toHaveLength(1);
    expect(screen.getByText('先生')).toBeInTheDocument();
    expect(screen.getByText('Noun · する verb')).toBeInTheDocument();
  });

  it('shows the verb group, and the dictionary form only where the group misleads', async () => {
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    expect(await screen.findByText('Verb · Group II')).toBeInTheDocument();
    expect(screen.getByText('Verb · Group I')).toBeInTheDocument();
    expect(screen.getAllByText(/^Dictionary form/)).toHaveLength(1);
    expect(screen.getByText('なさる')).toBeInTheDocument();
    expect(screen.queryByText('起きる')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
