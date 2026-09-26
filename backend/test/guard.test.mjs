import assert from 'node:assert/strict';
import test from 'node:test';
import {enforceSpoilerBoundary} from '../src/guard.mjs';
import {buildPrompt, parseModelJson} from '../src/prompt.mjs';

const request = {
  action: 'recap',
  boundary: 54,
  cues: [{start: 25, end: 55, text: 'Bunny enjoys the morning.'}],
  futureOnlyEntities: ['Frank'],
};

test('prompt states and preserves the playback boundary', () => {
  const prompt = buildPrompt(request);
  assert.match(prompt, /Playback boundary: 54 seconds/);
  assert.doesNotMatch(prompt, /Frank/);
});

test('parses fenced model JSON', () => {
  assert.equal(parseModelJson('```json\n{"answer":"Safe","confidence":"high"}\n```').answer, 'Safe');
});

test('replaces answers containing a future-only character', () => {
  const result = enforceSpoilerBoundary({answer: 'Frank arrives next.'}, request);
  assert.equal(result.confidence, 'fallback');
  assert.doesNotMatch(result.answer, /Frank/);
});
