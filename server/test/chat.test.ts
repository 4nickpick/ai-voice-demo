import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { buildServer } from '../src/server.js';

const config = loadConfig({ AUTH_TOKEN: 'x'.repeat(24), RATE_LIMIT_PER_MINUTE: '3' });
const auth = { authorization: `Bearer ${'x'.repeat(24)}` };

async function* fake() {
  yield 'Hello ';
  yield 'there.';
}

test('rejects missing token', async () => {
  const app = await buildServer(config, fake);
  const res = await app.inject({ method: 'POST', url: '/chat', payload: { sessionId: 's', text: 'hi' } });
  assert.equal(res.statusCode, 401);
});

test('rejects invalid body', async () => {
  const app = await buildServer(config, fake);
  const res = await app.inject({ method: 'POST', url: '/chat', headers: auth, payload: { sessionId: 's', text: '' } });
  assert.equal(res.statusCode, 400);
});

test('streams SSE text then done', async () => {
  const app = await buildServer(config, fake);
  const res = await app.inject({ method: 'POST', url: '/chat', headers: auth, payload: { sessionId: 's', text: 'hi' } });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'] as string, /text\/event-stream/);
  const events = res.body.trim().split('\n\n').map((l) => JSON.parse(l.replace(/^data: /, '')));
  assert.deepEqual(events, [
    { type: 'text', delta: 'Hello ' },
    { type: 'text', delta: 'there.' },
    { type: 'done' },
  ]);
});

test('reports llm failure as an error event', async () => {
  const app = await buildServer(config, async function* () {
    throw new Error('boom');
  });
  const res = await app.inject({ method: 'POST', url: '/chat', headers: auth, payload: { sessionId: 's', text: 'hi' } });
  assert.match(res.body, /"type":"error"/);
});

test('rate limits', async () => {
  const app = await buildServer(config, fake);
  const codes: number[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await app.inject({ method: 'POST', url: '/chat', headers: auth, payload: { sessionId: 's', text: 'hi' } });
    codes.push(r.statusCode);
  }
  assert.ok(codes.includes(429), `expected a 429 in ${codes}`);
});
