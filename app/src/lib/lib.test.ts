import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SentenceSplitter } from './sentences';
import { SseParser } from './sse';

test('splits sentences as they stream in', () => {
  const s = new SentenceSplitter();
  assert.deepEqual(s.push('It is about 3.'), []);
  assert.deepEqual(s.push('5 miles away. Take'), ['It is about 3.5 miles away.']);
  assert.deepEqual(s.push(' the left. Ok?'), ['Take the left.']);
  assert.deepEqual(s.flush(), ['Ok?']);
});

test('does not split on abbreviations', () => {
  const s = new SentenceSplitter();
  assert.deepEqual(s.push('Ask Dr. Smith about it. Then go'), ['Ask Dr. Smith about it.']);
});

test('sse parser handles frames split across chunks', () => {
  const p = new SseParser();
  assert.deepEqual(p.push('data: {"type":"text","del'), []);
  assert.deepEqual(p.push('ta":"hi"}\n\ndata: {"type":"done"}\n\n'), [
    { type: 'text', delta: 'hi' },
    { type: 'done' },
  ]);
});
