import { vi } from 'vitest';

/** jsdom has no Web Speech API. Installs one Japanese voice; returns what gets spoken. */
export function mockSpeech() {
  const spoken: SpeechSynthesisUtterance[] = [];
  const engine = { speaking: false, pending: false };
  const cancel = vi.fn(() => {
    engine.speaking = false;
  });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    }
  );
  vi.stubGlobal('speechSynthesis', Object.assign(engine, {
    getVoices: () => [{ name: 'Kyoko', lang: 'ja-JP', localService: true }],
    speak: (u: SpeechSynthesisUtterance) => {
      engine.speaking = true;
      spoken.push(u);
    },
    cancel,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  return { spoken, cancel };
}
