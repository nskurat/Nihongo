/**
 * Japanese text-to-speech through the browser's own voices (Web Speech API): free, no key.
 * One utterance plays at a time. Exposed as an external store so buttons can follow it
 * with `useSyncExternalStore` (see components/common/SpeakButton.tsx).
 */

export interface SpeechState {
  /** The device has at least one Japanese voice. */
  available: boolean;
  /** Id passed to `speak` for the utterance now playing, or null. */
  speakingId: string | null;
}

type VoiceInfo = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

/** Apple's novelty voices: listed first alphabetically, but robotic. */
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
const PREFERRED = /Kyoko|O-Ren|Otoya|Hattori|Nanami|Haruka|Ayumi/i;

function voiceScore(voice: VoiceInfo): number {
  if (NOVELTY.test(voice.name)) return 0;
  // On-device voices work offline and send nothing to a server.
  return 1 + (voice.localService ? 4 : 0) + (PREFERRED.test(voice.name) ? 2 : 0) + (/enhanced|premium/i.test(voice.name) ? 1 : 0);
}

/** The best Japanese voice, or null when there is none. Android reports `ja_JP`. */
export function pickJapaneseVoice<V extends VoiceInfo>(voices: readonly V[]): V | null {
  return voices
    .filter((v) => /^ja\b|^ja_/i.test(v.lang))
    .reduce<V | null>((best, v) => (!best || voiceScore(v) > voiceScore(best) ? v : best), null);
}

const IDLE: SpeechState = { available: false, speakingId: null };
let state: SpeechState = IDLE;
/** Kept referenced while playing: Chrome drops `onend` if the utterance is collected. */
let current: SpeechSynthesisUtterance | null = null;
/** Chrome silently drops a `speak()` made right after a `cancel()` that cut something off. */
export const RESTART_DELAY_MS = 100;
const listeners = new Set<() => void>();

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

function setState(next: Partial<SpeechState>) {
  const merged = { ...state, ...next };
  if (merged.available === state.available && merged.speakingId === state.speakingId) return;
  state = merged;
  listeners.forEach((notify) => notify());
}

// Voices load late in most browsers: empty at first, then `voiceschanged`.
function refreshVoices() {
  setState({ available: !!pickJapaneseVoice(synth()?.getVoices() ?? []) });
}

export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    synth()?.addEventListener?.('voiceschanged', refreshVoices);
    refreshVoices();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) synth()?.removeEventListener?.('voiceschanged', refreshVoices);
  };
}

export const getSpeechState = (): SpeechState => state;

export function stopSpeaking() {
  current = null;
  synth()?.cancel();
  setState({ speakingId: null });
}

/** Speaks `text`, replacing whatever is playing. */
export function speak(id: string, text: string) {
  const engine = synth();
  const voice = pickJapaneseVoice(engine?.getVoices() ?? []);
  if (!engine || !voice || !text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = 'ja-JP';
  // The replaced utterance also reports an end; only the current one may clear the state.
  const finish = () => {
    if (current !== utterance) return;
    current = null;
    setState({ speakingId: null });
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  current = utterance;
  setState({ speakingId: id });

  // Idle: speak inside the click, which iOS requires.
  if (!engine.speaking && !engine.pending) {
    engine.speak(utterance);
    return;
  }
  engine.cancel();
  setTimeout(() => {
    if (current === utterance) engine.speak(utterance);
  }, RESTART_DELAY_MS);
}
