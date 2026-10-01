import assert from 'node:assert/strict';
import test from 'node:test';
import {enforceSpoilerBoundary} from '../src/guard.mjs';
import {validateRequest} from '../src/handler.mjs';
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

test('prompt lists who is on screen in each cue', () => {
  const prompt = buildPrompt({
    ...request,
    action: 'who',
    cues: [{start: 30, end: 45, text: 'Animals appear.', entities: ['Frank', 'Rinky']}],
  });
  assert.match(prompt, /\(on screen: Frank, Rinky\)/);
});

const whoRequest = {
  ...request,
  action: 'who',
  cues: [{...request.cues[0], entities: ['Bunny']}],
  characters: {Bunny: 'a big, gentle rabbit'},
};

test('who fallback describes only characters from the latest cue', () => {
  const result = enforceSpoilerBoundary({answer: 'Frank arrives next.'}, whoRequest);
  assert.equal(result.answer, 'Bunny is a big, gentle rabbit.');
});

test('who answers must name a character on screen', () => {
  const result = enforceSpoilerBoundary({answer: 'A rabbit.', confidence: 'high'}, whoRequest);
  assert.equal(result.confidence, 'fallback');
  assert.equal(
    enforceSpoilerBoundary({answer: 'Bunny is a rabbit.', confidence: 'high'}, whoRequest).answer,
    'Bunny is a rabbit.',
  );
});

test('who answers may not name characters who are off screen', () => {
  const result = enforceSpoilerBoundary(
    {answer: 'Bunny is a rabbit. Gimera is a chinchilla.', confidence: 'high'},
    {
      ...whoRequest,
      cues: [
        {start: 46, end: 52, text: 'Animals appear.', entities: ['Gimera']},
        {start: 52, end: 56, text: 'Bunny rests.', entities: ['Bunny']},
      ],
    },
  );
  assert.equal(result.answer, 'Bunny is a big, gentle rabbit.');
});

test('who with nobody on screen never reaches the model answer', () => {
  const result = enforceSpoilerBoundary(
    {answer: 'Who is this?', confidence: 'low'},
    {...whoRequest, cues: [{start: 0, end: 5, text: 'A quiet forest.', entities: []}]},
  );
  assert.equal(result.answer, 'No characters have appeared on screen yet.');
});

test('simplify prompt targets only the latest cue', () => {
  const prompt = buildPrompt({
    ...request,
    action: 'simplify',
    cues: [
      {start: 0, end: 5, text: 'Morning.', entities: []},
      {start: 5, end: 9, text: 'Bunny wakes up.', entities: ['Bunny']},
    ],
  });
  assert.match(prompt, /Rewrite ONLY the latest cue/);
  assert.match(prompt, /Latest cue:\n\[5-9\] Bunny wakes up\./);
});

test('answers too long for the TV card fall back to reviewed text', () => {
  const long = Array.from({length: 31}, () => 'word').join(' ');
  const result = enforceSpoilerBoundary(
    {answer: long, confidence: 'high'},
    {...request, cues: [{...request.cues[0], recap: 'Short and reviewed.'}]},
  );
  assert.equal(result.answer, 'Short and reviewed.');
});

test('strips an echoed question before the answer', () => {
  const result = enforceSpoilerBoundary(
    {answer: '"Who\'s that?"\nBunny is a rabbit.', confidence: 'high'},
    whoRequest,
  );
  assert.equal(result.answer, 'Bunny is a rabbit.');
  assert.equal(
    enforceSpoilerBoundary({answer: '<Bunny> is a rabbit.'}, whoRequest).answer,
    'Bunny is a rabbit.',
  );
});

test('recap fallback uses the reviewed catch-up text', () => {
  const result = enforceSpoilerBoundary(
    {answer: ''},
    {...request, cues: [{...request.cues[0], recap: 'Bunny is up. Nothing has happened yet.'}]},
  );
  assert.equal(result.answer, 'Bunny is up. Nothing has happened yet.');
});

test('simplify fallback uses the reviewed plain-language text', () => {
  const result = enforceSpoilerBoundary(
    {answer: ''},
    {...request, action: 'simplify', cues: [{...request.cues[0], simple: 'The rabbit is happy.'}]},
  );
  assert.equal(result.answer, 'In simple terms: The rabbit is happy.');
});

test('validateRequest drops future cues and notes for characters not yet seen', () => {
  const valid = validateRequest({
    action: 'who',
    boundary: 10,
    cues: [
      {start: 5, end: 9, text: 'Bunny wakes up.', entities: ['Bunny']},
      {start: 46, end: 52, text: 'Animals appear.', entities: ['Frank']},
    ],
    characters: {Bunny: 'a rabbit', Frank: 'a flying squirrel'},
  });
  assert.equal(valid.cues.length, 1);
  assert.deepEqual(valid.characters, {Bunny: 'a rabbit'});
});
