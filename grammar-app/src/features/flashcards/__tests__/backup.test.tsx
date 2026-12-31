import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { createBackup } from '../../../services/progress/backup';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber, review } from '../../../services/progress/srs';
import { restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { axeViolations } from '../../../test/axe';
import { renderWithRouter } from '../../../test/renderWithRouter';

const today = () => dayNumber(new Date());
const dueCard = () => review(null, 'good', today() - 2);
const jsonFile = (text: string) => new File([text], 'backup.json', { type: 'application/json' });

async function openBackup() {
  const user = userEvent.setup();
  renderWithRouter(<App />, { route: '/review' });
  await user.click(await screen.findByRole('button', { name: 'Back up or restore progress' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Back up progress' }));
  return { user, dialog };
}

beforeEach(() => {
  serveFixtureContent();
  setProgressStore(new LocalStorageProgressStore());
});
afterEach(() => {
  restoreContentSource();
  vi.unstubAllGlobals();
});

describe('progress backup', () => {
  it('downloads everything studied', async () => {
    await progressRepository.putRecords({ 'n5-vocab-1-1': dueCard(), 'n4-vocab-1-1': dueCard() });
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => (blobs.push(b as Blob), 'blob:x'));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { user, dialog } = await openBackup();
    expect(await dialog.findByText('2 cards studied.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Download backup' }));
    expect(await dialog.findByText(/Backup created/)).toBeInTheDocument();
    expect(click).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(await blobs[0].text());
    expect(Object.keys(saved.cards).sort()).toEqual(['n4-vocab-1-1', 'n5-vocab-1-1']);
  });

  it('shows what a restore changes, writes only on Restore, then reviews what is due', async () => {
    const { user, dialog } = await openBackup();
    expect(await dialog.findByText('Nothing studied yet.')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Download backup' })).toBeDisabled();
    expect(await axeViolations(screen.getByRole('dialog'))).toEqual([]);

    const backup = jsonFile(createBackup({ 'n5-vocab-1-1': dueCard() }, new Date(2026, 0, 5, 12)));
    await user.upload(dialog.getByLabelText('Choose backup file'), backup);
    expect(await dialog.findByText('Backup from 5 January 2026. Restoring it will:')).toBeInTheDocument();
    expect(dialog.getByText('add 1 card not studied in this browser')).toBeInTheDocument();
    expect(await axeViolations(screen.getByRole('dialog'))).toEqual([]);
    expect(await progressRepository.getAll()).toEqual({});

    await user.click(dialog.getByRole('button', { name: 'Restore' }));
    expect(await dialog.findByText('Restored. 1 card changed.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('学生')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Review 1 due' })).toBeInTheDocument();
  });

  it('cancel changes nothing', async () => {
    const { user, dialog } = await openBackup();
    await user.upload(dialog.getByLabelText('Choose backup file'), jsonFile(createBackup({ 'n5-vocab-1-1': dueCard() }, new Date())));
    await user.click(await dialog.findByRole('button', { name: 'Cancel' }));
    expect(dialog.getByLabelText('Choose backup file')).toBeInTheDocument();
    expect(await progressRepository.getAll()).toEqual({});
  });

  it('says so when the backup has nothing new, or is not a backup', async () => {
    await progressRepository.putRecords({ 'n5-vocab-1-1': dueCard() });
    const { user, dialog } = await openBackup();
    await user.upload(dialog.getByLabelText('Choose backup file'), jsonFile('{"a":1}'));
    expect(await dialog.findByRole('alert')).toHaveTextContent(/isn't a progress backup/);
    await user.upload(dialog.getByLabelText('Choose backup file'), jsonFile(createBackup({ 'n5-vocab-1-1': dueCard() }, new Date())));
    expect(await dialog.findByText(/already has everything/)).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
  });

  it('warns when the restored cards cannot be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setProgressStore(new LocalStorageProgressStore(null));
    const { user, dialog } = await openBackup();
    await user.upload(dialog.getByLabelText('Choose backup file'), jsonFile(createBackup({ 'n5-vocab-1-1': dueCard() }, new Date())));
    await user.click(await dialog.findByRole('button', { name: 'Restore' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(/storage is full or blocked/);
  });

  it('keeps flashcard keys away from the card behind the dialog', async () => {
    await progressRepository.putRecords({ 'n5-vocab-1-1': dueCard() });
    const { user } = await openBackup();
    (document.activeElement as HTMLElement).blur();
    await user.keyboard(' ');
    await waitFor(() => expect(screen.queryByText('student')).not.toBeInTheDocument());
  });
});
