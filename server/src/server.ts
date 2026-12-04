import { timingSafeEqual } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { ChatEvent, ChatRequest } from '../../shared/types.js';
import { CHAT_LIMITS } from '../../shared/types.js';
import type { Config } from './config.js';
import type { LlmStreamer } from './llm.js';

function tokenMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function buildServer(config: Config, llm: LlmStreamer): Promise<FastifyInstance> {
  // Logger never prints request bodies, so transcripts are not logged.
  const app = Fastify({ logger: { level: 'info' }, bodyLimit: config.maxBodyBytes });

  await app.register(rateLimit, {
    max: config.rateLimitPerMinute,
    timeWindow: '1 minute',
  });

  app.get('/health', async () => ({ ok: true }));

  app.addHook('onRequest', async (req, reply) => {
    if (req.url === '/health') return;
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!tokenMatches(token, config.authToken)) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
  });

  app.post<{ Body: ChatRequest }>(
    '/chat',
    {
      schema: {
        body: {
          type: 'object',
          required: ['sessionId', 'text'],
          additionalProperties: false,
          properties: {
            sessionId: { type: 'string', minLength: 1, maxLength: 64 },
            text: { type: 'string', minLength: 1, maxLength: CHAT_LIMITS.maxTextChars },
          },
        },
      },
    },
    async (req, reply) => {
      const abort = new AbortController();
      reply.raw.on('close', () => abort.abort());

      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      const send = (event: ChatEvent) => {
        if (!reply.raw.writableEnded) reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      try {
        for await (const delta of llm([{ role: 'user', content: req.body.text }], abort.signal)) {
          send({ type: 'text', delta });
        }
        send({ type: 'done' });
      } catch (err) {
        if (!abort.signal.aborted) {
          req.log.error({ err }, 'llm stream failed');
          send({ type: 'error', message: 'The assistant is unavailable right now.' });
        }
      } finally {
        reply.raw.end();
      }
    },
  );

  return app;
}
