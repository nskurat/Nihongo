import { ReactNode } from 'react';
import { BookOpenCheck, ExternalLink, X } from 'lucide-react';
import Modal from './Modal';
import { APP_LICENCES, DATA_SOURCES } from '../../utils/sources';

interface SourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** A link that opens in a new tab and says so to screen readers. */
function NewTabLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:decoration-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm"
    >
      {children}
      <ExternalLink size={12} aria-hidden="true" />
      {/* A real space text node: a space inside the hidden span is dropped from the name. */}
      {' '}
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Credits every data source with its licence (CC BY and CC BY-SA require it). */
export default function SourcesModal({ isOpen, onClose }: SourcesModalProps) {
  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      labelledBy="sources-title"
      className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex justify-between items-start">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/20 border border-indigo-400/30 rounded-xl text-indigo-300">
            <BookOpenCheck size={22} aria-hidden="true" />
          </div>
          <div>
            <h2 id="sources-title" className="text-xl font-bold text-white">
              Sources &amp; licences
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">The data this app is built from, and how you may reuse it</p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm text-slate-700">
        <section aria-labelledby="sources-data-heading">
          <h3 id="sources-data-heading" className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-3">
            Data sources
          </h3>
          <ul className="divide-y divide-slate-100">
            {DATA_SOURCES.map((s) => (
              <li key={s.name} className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4">
                <div>
                  <NewTabLink href={s.url}>{s.name}</NewTabLink>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {s.author} · {s.usedFor}
                  </p>
                </div>
                <p className="text-xs shrink-0">
                  <span className="sr-only">Licence: </span>
                  <NewTabLink href={s.licenceUrl}>{s.licence}</NewTabLink>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sources-app-heading" className="rounded-xl bg-slate-50 border border-slate-200 p-4">
          <h3 id="sources-app-heading" className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
            This app
          </h3>
          <p>
            The lessons and data are licensed under{' '}
            <NewTabLink href={APP_LICENCES.content.url}>{APP_LICENCES.content.licence}</NewTabLink>, so you may
            reuse them with credit and under the same licence. The code is licensed under{' '}
            <NewTabLink href={APP_LICENCES.code.url}>{APP_LICENCES.code.licence}</NewTabLink>. Source:{' '}
            <NewTabLink href={APP_LICENCES.repository}>GitHub</NewTabLink>.
          </p>
          <p className="text-xs text-slate-600 mt-2">
            Reading passages are generated on request by the AI provider you choose in AI settings.
          </p>
        </section>
      </div>

      <div className="px-6 py-4 border-t border-slate-100 flex justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
