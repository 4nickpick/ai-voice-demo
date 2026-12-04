import * as Speech from 'expo-speech';
import type { TtsProvider } from './types';

export interface AndroidTtsOptions {
  language?: string;
  rate?: number;
  pitch?: number;
}

/**
 * Android TextToSpeech via expo-speech. We keep our own queue so a barge-in stop() reliably
 * drops everything pending and so we know exactly when speech has finished.
 */
export class AndroidTtsProvider implements TtsProvider {
  private queue: string[] = [];
  private playing = false;
  private generation = 0;
  private idleListeners = new Set<() => void>();

  constructor(private options: AndroidTtsOptions = {}) {}

  speak(text: string): void {
    if (!text.trim()) return;
    this.queue.push(text);
    if (!this.playing) this.playNext();
  }

  stop(): void {
    this.generation++;
    this.queue = [];
    const wasPlaying = this.playing;
    this.playing = false;
    void Speech.stop();
    if (wasPlaying) this.notifyIdle();
  }

  isBusy(): boolean {
    return this.playing || this.queue.length > 0;
  }

  onIdle(cb: () => void): () => void {
    this.idleListeners.add(cb);
    return () => this.idleListeners.delete(cb);
  }

  private playNext() {
    const text = this.queue.shift();
    if (text === undefined) {
      this.playing = false;
      this.notifyIdle();
      return;
    }
    this.playing = true;
    const gen = this.generation;
    const advance = () => {
      if (gen === this.generation) this.playNext();
    };
    Speech.speak(text, {
      language: this.options.language ?? 'en-US',
      rate: this.options.rate ?? 1.0,
      pitch: this.options.pitch ?? 1.0,
      onDone: advance,
      onError: advance,
    });
  }

  private notifyIdle() {
    this.idleListeners.forEach((cb) => cb());
  }
}
