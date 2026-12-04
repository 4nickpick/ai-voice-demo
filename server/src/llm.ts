import Anthropic from '@anthropic-ai/sdk';
import type { Config } from './config.js';
import { SYSTEM_PROMPT } from './persona.js';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Streams reply text deltas. Abort via the signal when the client goes away. */
export type LlmStreamer = (messages: LlmMessage[], signal: AbortSignal) => AsyncIterable<string>;

export function createAnthropicStreamer(config: Config): LlmStreamer {
  const client = new Anthropic({ apiKey: config.anthropicApiKey });
  return async function* (messages, signal) {
    const stream = client.messages.stream(
      {
        model: config.model,
        max_tokens: config.maxTokens,
        system: SYSTEM_PROMPT,
        messages,
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }
  };
}
