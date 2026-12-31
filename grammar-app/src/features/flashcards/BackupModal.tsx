import { ChangeEvent, ReactNode, useEffect, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import Modal from '../../components/common/Modal';
import {
  Backup, backupFileName, BackupError, createBackup, parseBackup, planRestore, RestorePlan,
} from '../../services/progress/backup';
import { progressRepository } from '../../services/progress/ProgressStore';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-600';
const BUTTON = `inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-lg text-sm font-bold border cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
const PRIMARY = `${BUTTON} bg-emerald-700 hover:bg-emerald-800 border-emerald-700 text-white`;
const SECONDARY = `${BUTTON} bg-white hover:bg-slate-100 border-slate-300 text-slate-800`;

const ERRORS: Record<BackupError, string> = {
  'not-a-backup': "This file isn't a progress backup, or it is damaged. Nothing was changed.",
  'newer-version': 'This backup was made by a newer version of the app. Reload the page and try again.',
};

const cards = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari may start reading the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type Restore =
  | { step: 'choose'; error?: string }
  | { step: 'confirm'; backup: Backup; plan: RestorePlan }
  | { step: 'done'; changed: number; saved: boolean };

interface BackupModalProps {
  onClose: () => void;
  /** Called after a restore has changed the stored progress. */
  onRestored: () => void;
}

/** Save review progress to a file, or bring it back from one. Mounted while open. */
export default function BackupModal({ onClose, onRestored }: BackupModalProps) {
  const [studied, setStudied] = useState<number | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [restore, setRestore] = useState<Restore>({ step: 'choose' });

  useEffect(() => {
    let cancelled = false;
    void progressRepository.getAll().then((all) => {
      if (!cancelled) setStudied(Object.keys(all).length);
    });
    return () => {
      cancelled = true;
    };
  }, [restore.step]);

  const save = async () => {
    const now = new Date();
    download(createBackup(await progressRepository.getAll(), now), backupFileName(now));
    setDownloaded(true);
  };

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const backup = await file.text().then(parseBackup, (): BackupError => 'not-a-backup');
    // Choosing the same file again must count as a change.
    input.value = '';
    if (typeof backup === 'string') setRestore({ step: 'choose', error: ERRORS[backup] });
    else setRestore({ step: 'confirm', backup, plan: planRestore(await progressRepository.getAll(), backup.cards) });
  };

  const apply = async (backup: Backup) => {
    // Planned again: another tab may have added reviews while the summary was on screen.
    const { records } = planRestore(await progressRepository.getAll(), backup.cards);
    const saved = await progressRepository.putRecords(records);
    setRestore({ step: 'done', changed: Object.keys(records).length, saved });
    onRestored();
  };

  return (
    <Modal
      open
      onClose={onClose}
      labelledBy="backup-title"
      className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg"
    >
      <div className="px-6 pt-5 flex justify-between items-start gap-4">
        <h2 id="backup-title" className="text-xl font-bold text-slate-900">Back up progress</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`-mr-2 w-11 h-11 -mt-2 shrink-0 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer ${FOCUS}`}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="px-6 pb-6 text-sm text-slate-700 divide-y divide-slate-200">
        <section aria-labelledby="backup-save" className="pb-5">
          <p>
            Your flashcard progress is stored only in this browser, and some browsers clear it if you stay away
            for a while. Saved stories, AI notes and API keys are not part of the backup.
          </p>
          <h3 id="backup-save" className="mt-4 font-bold text-slate-900">Save a file</h3>
          <p className="mt-1">{studied === 0 ? 'Nothing studied yet.' : studied !== null && `${cards(studied)} studied.`}</p>
          <button type="button" onClick={() => void save()} disabled={!studied} className={`mt-3 ${PRIMARY}`}>
            <Download size={16} aria-hidden="true" /> Download backup
          </button>
          <p role="status" className="mt-2">{downloaded && 'Backup created. Keep the file somewhere safe.'}</p>
        </section>

        <section aria-labelledby="backup-restore" className="pt-5">
          <h3 id="backup-restore" className="font-bold text-slate-900">Restore from a file</h3>
          <RestoreSteps restore={restore}>
            {restore.step === 'confirm' && Object.keys(restore.plan.records).length > 0 ? (
              <>
                <button type="button" autoFocus onClick={() => void apply(restore.backup)} className={PRIMARY}>
                  Restore
                </button>
                <button type="button" onClick={() => setRestore({ step: 'choose' })} className={SECONDARY}>
                  Cancel
                </button>
              </>
            ) : (
              <label className={`${SECONDARY} has-focus-visible:ring-2 has-focus-visible:ring-offset-2 has-focus-visible:ring-indigo-600`}>
                <Upload size={16} aria-hidden="true" />
                {restore.step === 'choose' ? 'Choose backup file' : 'Choose another file'}
                <input type="file" accept=".json,application/json" onChange={(e) => void choose(e)} className="sr-only" />
              </label>
            )}
          </RestoreSteps>
        </section>
      </div>
    </Modal>
  );
}

function RestoreSteps({ restore, children }: { restore: Restore; children: ReactNode }) {
  return (
    <>
      <div role="status">
        {restore.step === 'choose' && !restore.error && (
          <p className="mt-1">You will see what changes before anything is written.</p>
        )}
        {restore.step === 'confirm' && <PlanSummary {...restore} />}
        {restore.step === 'done' && restore.saved && (
          <p className="mt-1 font-semibold text-emerald-800">Restored. {cards(restore.changed)} changed.</p>
        )}
      </div>
      {restore.step === 'choose' && restore.error && (
        <p role="alert" className="mt-1 font-semibold text-red-700">{restore.error}</p>
      )}
      {restore.step === 'done' && !restore.saved && (
        <p role="alert" className="mt-1 font-semibold text-red-700">
          Not everything could be saved: this browser's storage is full or blocked. Keep the backup file.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </>
  );
}

function PlanSummary({ backup, plan }: { backup: Backup; plan: RestorePlan }) {
  const made = backup.createdAt
    ? `Backup from ${new Date(backup.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : 'Backup';
  if (plan.added + plan.updated === 0) {
    return <p className="mt-1">{made}: this browser already has everything in it.</p>;
  }
  return (
    <>
      <p className="mt-1">{made}. Restoring it will:</p>
      <ul className="mt-1 list-disc pl-5">
        {plan.added > 0 && <li>add {cards(plan.added)} not studied in this browser</li>}
        {plan.updated > 0 && <li>update {cards(plan.updated)} reviewed more recently in the backup</li>}
        {plan.kept > 0 && <li>keep {cards(plan.kept)} as they are here, where the last review is as recent or newer</li>}
      </ul>
      <p className="mt-1">Nothing is deleted.</p>
    </>
  );
}
