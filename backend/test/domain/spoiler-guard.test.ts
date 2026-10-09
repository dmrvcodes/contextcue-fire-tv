import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  enforceSpoilerBoundary,
  modelWordTargetFor,
  safeFallback,
} from '../../src/domain/spoiler-guard.ts';
import {bunnyRequest} from '../fixtures.ts';

const whoRequest = bunnyRequest({action: 'who'});

describe('enforceSpoilerBoundary', () => {
  it('gives the model a safety margin below the non-negotiable TV-card maximum', () => {
    assert.equal(modelWordTargetFor(bunnyRequest()), 18);
    assert.equal(modelWordTargetFor(whoRequest), 24);
    assert.equal(
      modelWordTargetFor(bunnyRequest({recapPreference: {recapDepth: 'quick', languageComplexity: 'standard'}})),
      10,
    );
  });

  it('passes a safe model answer through with its confidence', () => {
    assert.deepEqual(
      enforceSpoilerBoundary({answer: 'Bunny is up and stretching.', confidence: 'high'}, bunnyRequest()),
      {answer: 'Bunny is up and stretching.', confidence: 'high', spoilerSafe: true},
    );
  });

  it('replaces an answer that names a future-only character', () => {
    const result = enforceSpoilerBoundary({answer: 'Frank arrives next.'}, bunnyRequest());
    assert.equal(result.rejectedBecause, 'future_entity');
    assert.equal(result.confidence, 'fallback');
    assert.equal(result.answer, 'Bunny just woke up. Nothing important has happened yet.');
  });

  it('replaces answers too long for the TV card', () => {
    const long = Array.from({length: 31}, () => 'word').join(' ');
    assert.equal(enforceSpoilerBoundary({answer: long}, bunnyRequest()).rejectedBecause, 'too_long');
  });

  it('replaces a missing or empty answer', () => {
    assert.equal(enforceSpoilerBoundary(undefined, bunnyRequest()).rejectedBecause, 'no_answer');
    assert.equal(enforceSpoilerBoundary({answer: '  '}, bunnyRequest()).rejectedBecause, 'no_answer');
  });

  it('strips an echoed question and template brackets', () => {
    assert.equal(
      enforceSpoilerBoundary({answer: '"Who\'s that?"\n<Bunny> is a big, gentle rabbit.'}, whoRequest).answer,
      'Bunny is a big, gentle rabbit.',
    );
  });

  it("requires Who's that? to name someone on screen, and nobody else", () => {
    assert.equal(enforceSpoilerBoundary({answer: 'A rabbit.'}, whoRequest).rejectedBecause, 'off_screen_character');
    const earlierCharacter = bunnyRequest({
      action: 'who',
      cues: [
        {start: 46, end: 52, text: 'Animals appear.', entities: ['Gimera']},
        {start: 52, end: 56, text: 'Bunny rests.', entities: ['Bunny']},
      ],
      futureOnlyEntities: [],
    });
    assert.equal(
      enforceSpoilerBoundary({answer: 'Bunny is a rabbit. Gimera is a chinchilla.'}, earlierCharacter)
        .rejectedBecause,
      'off_screen_character',
    );
  });

  it("requires Who's that? to cover every character in a multi-person frame", () => {
    const group = bunnyRequest({
      action: 'who',
      cues: [
        {
          start: 46,
          end: 52,
          text: 'Frank, Rinky and Gimera watch Bunny.',
          entities: ['Frank', 'Rinky', 'Gimera'],
        },
      ],
      characters: {
        Frank: 'a flying squirrel',
        Rinky: 'a squirrel',
        Gimera: 'a chinchilla',
      },
      futureOnlyEntities: [],
    });
    assert.equal(
      enforceSpoilerBoundary({answer: 'Frank is a flying squirrel.'}, group).rejectedBecause,
      'incomplete_character_set',
    );
  });

  it("requires Who's that? to preserve every approved character description", () => {
    assert.equal(
      enforceSpoilerBoundary({answer: 'Bunny.'}, whoRequest).rejectedBecause,
      'incomplete_character_description',
    );
    assert.equal(
      enforceSpoilerBoundary({answer: 'Bunny is a big, gentle rabbit.'}, whoRequest).spoilerSafe,
      true,
    );
  });
});

describe('safeFallback', () => {
  it('uses the reviewed catch-up text for recap', () => {
    assert.equal(safeFallback(bunnyRequest()), 'Bunny just woke up. Nothing important has happened yet.');
  });

  it('describes on-screen characters from the catalog notes', () => {
    assert.equal(safeFallback(whoRequest), 'Bunny is a big, gentle rabbit.');
  });

  it('handles a moment before anything has happened', () => {
    assert.equal(
      safeFallback(bunnyRequest({cues: []})),
      'The story is just beginning. Keep watching to learn more.',
    );
    assert.equal(
      safeFallback(bunnyRequest({action: 'who', cues: [{start: 0, end: 5, text: 'A quiet forest.', entities: []}]})),
      'No characters have appeared on screen yet.',
    );
  });
});
