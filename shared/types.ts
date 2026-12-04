/**
 * Types shared by /app and /server. Types only (no runtime code) so Metro and
 * tsx can both import them with `import type` and nothing has to be bundled.
 */

/** POST /chat request body. */
export interface ChatRequest {
  /** Client-generated session id. Used for rolling memory from milestone 4. */
  sessionId: string;
  /** The user's transcribed utterance. */
  text: string;
}

/** One server-sent event on the /chat stream, JSON-encoded in the `data:` field. */
export type ChatEvent =
  | { type: 'text'; delta: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

export const CHAT_LIMITS = {
  maxTextChars: 2000,
} as const;
