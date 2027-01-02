import MarkdownViewer from '../../components/common/MarkdownViewer';
import type { GrammarItem } from '../../types/japanese';

/** What a grammar point means and how it is used: in prose, then tables or lists, then a note. */
export default function GrammarExplanation({ item }: { item: GrammarItem }) {
  return (
    <div className="space-y-3 text-slate-600 text-sm leading-relaxed">
      <MarkdownViewer content={item.explanation} />
      {item.details && item.details !== item.explanation && <MarkdownViewer content={item.details} />}
      {item.note && (
        <div className="flex gap-2 rounded-lg bg-indigo-50/70 border-l-4 border-indigo-300 px-3 py-2">
          <span className="font-bold text-indigo-900">Note</span>
          <MarkdownViewer content={item.note} className="min-w-0 [&>p:last-child]:mb-0!" />
        </div>
      )}
    </div>
  );
}
