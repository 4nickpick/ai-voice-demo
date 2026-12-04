import { fetch } from 'expo/fetch';
import type { ChatEvent, ChatRequest } from '../../../shared/types';
import { AUTH_TOKEN, SERVER_URL } from '../config';
import { SseParser } from './sse';

/** POST /chat and invoke onEvent for each streamed event. Abort via the signal to barge in. */
export async function streamChat(
  req: ChatRequest,
  signal: AbortSignal,
  onEvent: (e: ChatEvent) => void,
): Promise<void> {
  const res = await fetch(`${SERVER_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(req),
    signal,
  });
  if (res.status === 401) throw new Error('Server rejected the auth token.');
  if (res.status === 429) throw new Error('Too many requests. Wait a moment.');
  if (!res.ok || !res.body) throw new Error(`Server error ${res.status}.`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    for (const e of parser.push(decoder.decode(value, { stream: true }))) onEvent(e);
  }
}
