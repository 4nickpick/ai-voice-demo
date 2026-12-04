import type { ChatEvent } from '../../../shared/types';

/** Incremental parser for the server's `data: <json>\n\n` event stream. */
export class SseParser {
  private buf = '';

  push(chunk: string): ChatEvent[] {
    this.buf += chunk;
    const events: ChatEvent[] = [];
    let idx: number;
    while ((idx = this.buf.indexOf('\n\n')) !== -1) {
      const block = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx + 2);
      for (const line of block.split('\n')) {
        if (!line.startsWith('data:')) continue;
        try {
          events.push(JSON.parse(line.slice(5).trim()) as ChatEvent);
        } catch {
          // Ignore malformed frames rather than killing the whole reply.
        }
      }
    }
    return events;
  }
}
