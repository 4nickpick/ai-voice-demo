import {
  ExpoSpeechRecognitionModule,
  type ExpoSpeechRecognitionErrorEvent,
  type ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import type { SttHandlers, SttProvider } from './types';

/**
 * Android SpeechRecognizer, on-device when the device supports it (lowest latency, works offline),
 * with one automatic fallback to the network recognizer if the on-device language pack is missing.
 */
export class AndroidSttProvider implements SttProvider {
  private subs: { remove(): void }[] = [];
  private lastText = '';
  private delivered = false;
  private onDevice = false;

  async ensurePermission(): Promise<boolean> {
    const res = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    return res.granted;
  }

  start(handlers: SttHandlers): void {
    this.cleanup();
    this.lastText = '';
    this.delivered = false;
    this.onDevice = ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
    this.begin(handlers, true);
  }

  private begin(handlers: SttHandlers, allowFallback: boolean) {
    const deliver = (text: string) => {
      if (this.delivered) return;
      this.delivered = true;
      handlers.onFinal(text.trim());
    };

    this.subs.forEach((s) => s.remove());
    this.subs = [
      ExpoSpeechRecognitionModule.addListener('result', (e: ExpoSpeechRecognitionResultEvent) => {
        const text = e.results[0]?.transcript ?? '';
        this.lastText = text;
        if (e.isFinal) deliver(text);
        else handlers.onPartial(text);
      }),
      ExpoSpeechRecognitionModule.addListener('error', (e: ExpoSpeechRecognitionErrorEvent) => {
        if (e.error === 'aborted' || this.delivered) return;
        if (e.error === 'no-speech') return deliver(this.lastText);
        if (allowFallback && this.onDevice && e.error === 'language-not-supported') {
          this.onDevice = false;
          return this.begin(handlers, false);
        }
        this.delivered = true;
        handlers.onError(`Speech recognition failed: ${e.error}`);
      }),
      // If recognition ends without a final result, fall back to the last partial.
      ExpoSpeechRecognitionModule.addListener('end', () => deliver(this.lastText)),
    ];

    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: true,
      continuous: false,
      requiresOnDeviceRecognition: this.onDevice,
    });
  }

  stop(): void {
    ExpoSpeechRecognitionModule.stop();
  }

  abort(): void {
    this.delivered = true;
    ExpoSpeechRecognitionModule.abort();
    this.cleanup();
  }

  private cleanup() {
    this.subs.forEach((s) => s.remove());
    this.subs = [];
  }
}
