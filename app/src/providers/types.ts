export interface SttHandlers {
  /** Interim transcript while the user is still talking. */
  onPartial(text: string): void;
  /** Final transcript. Called at most once per start(); empty string if nothing was heard. */
  onFinal(text: string): void;
  onError(message: string): void;
}

export interface SttProvider {
  /** Ask for mic permission. Resolves false if denied. */
  ensurePermission(): Promise<boolean>;
  start(handlers: SttHandlers): void;
  /** Stop capturing and deliver the final transcript. */
  stop(): void;
  /** Stop capturing and discard everything. */
  abort(): void;
}

export interface TtsProvider {
  /** Queue a chunk of text to be spoken after anything already queued. */
  speak(text: string): void;
  /** Stop immediately and drop the queue (barge-in). */
  stop(): void;
  /** Whether anything is playing or queued. */
  isBusy(): boolean;
  /** Called every time the queue drains to empty. Returns an unsubscribe function. */
  onIdle(cb: () => void): () => void;
}
