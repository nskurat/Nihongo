import { useEffect, useId, useSyncExternalStore } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { getSpeechState, speak, stopSpeaking, subscribeSpeech } from '../../services/speech/speech';

interface SpeakButtonProps {
  /** What is spoken: pass it through `wordSpeech` / `sentenceSpeech`. */
  text: string;
  /** What the learner sees, for the accessible name. */
  label: string;
  className?: string;
}

/** Plays Japanese audio; press again to stop. Renders nothing without a Japanese voice. */
export default function SpeakButton({ text, label, className = '' }: SpeakButtonProps) {
  const id = useId();
  const { available, speakingId } = useSyncExternalStore(subscribeSpeech, getSpeechState);
  const speaking = speakingId === id;

  // Leaving the lesson or closing the dialog stops the audio it started.
  useEffect(
    () => () => {
      if (getSpeechState().speakingId === id) stopSpeaking();
    },
    [id]
  );

  if (!available || !text) return null;

  const name = `${speaking ? 'Stop' : 'Play'} audio: ${label}`;
  const Icon = speaking ? Square : Volume2;
  return (
    <button
      type="button"
      onClick={() => (speaking ? stopSpeaking() : speak(id, text))}
      aria-label={name}
      title={speaking ? 'Stop audio' : 'Play audio'}
      className={`inline-flex items-center justify-center shrink-0 w-8 h-8 max-md:w-10 max-md:h-10 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
        speaking ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-indigo-50 hover:text-indigo-700'
      } ${className}`}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
