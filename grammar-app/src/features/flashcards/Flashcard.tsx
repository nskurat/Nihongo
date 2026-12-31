import SpeakButton from '../../components/common/SpeakButton';
import { sentenceSpeech, wordSpeech } from '../../services/speech/speechText';
import { useAppStore } from '../../store/useAppStore';
import type { VocabItem } from '../../types/japanese';
import { posShortLabel } from '../../utils/pos';

const HAS_KANJI = /[\u3400-\u9fff々]/;

interface FlashcardProps {
  item: VocabItem;
  revealed: boolean;
  /** Another word of the level is spelled the same, so the word alone is not a fair question. */
  hasTwin: boolean;
  showSource: boolean;
}

export default function Flashcard({ item, revealed, hasTwin, showSource }: FlashcardProps) {
  const { showTranslations } = useAppStore();
  const speak = <SpeakButton text={wordSpeech(item.word, item.reading)} label={item.word} />;

  if (!revealed) {
    return (
      <>
        <div className="flex items-center justify-center gap-2">
          <p lang="ja" className="text-4xl font-bold text-emerald-950 break-words min-w-0">{item.word}</p>
          {/* With kanji, audio would give the reading away. */}
          {!HAS_KANJI.test(item.word) && speak}
        </div>
        {hasTwin &&
          (item.exampleJp ? (
            <p lang="ja" className="mt-4 text-slate-700">{item.exampleJp}</p>
          ) : (
            <p className="mt-4 text-sm text-slate-600">Another word is written the same way.</p>
          ))}
      </>
    );
  }

  return (
    <>
      {showSource && (
        <p className="mb-3 text-xs font-semibold text-slate-600">
          {item.level} Lesson {item.lesson}
        </p>
      )}
      {item.reading !== item.word && (
        <p lang="ja" className="text-lg font-medium text-slate-600">{item.reading}</p>
      )}
      <div className="flex items-center justify-center gap-2">
        <p lang="ja" className="text-4xl font-bold text-emerald-950 break-words min-w-0">{item.word}</p>
        {speak}
      </div>
      <p className="mt-4 text-xl font-semibold text-slate-800">{item.meaning}</p>
      {item.pos && <p className="mt-2 text-sm text-slate-600">{posShortLabel(item.pos, item.suru)}</p>}
      {item.lemma && (
        <p className="mt-1 text-sm text-slate-600">
          Dictionary form: <span lang="ja" className="font-bold">{item.lemma}</span>
        </p>
      )}
      {item.exampleJp && (
        <div className="mt-5 w-full bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center gap-2 text-left">
          <div className="flex-1 min-w-0">
            <p lang="ja" className="font-bold text-slate-800">{item.exampleJp}</p>
            {showTranslations && item.exampleEn && <p className="text-sm text-slate-600 mt-0.5">{item.exampleEn}</p>}
          </div>
          <SpeakButton text={sentenceSpeech(item.exampleJp)} label={item.exampleJp} />
        </div>
      )}
    </>
  );
}
