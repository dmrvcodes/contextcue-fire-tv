import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  enforceSpoilerBoundary,
  minimumWordsFor,
  modelWordTargetFor,
  requiredDetailedCueIds,
  safeFallback,
} from '../../src/domain/spoiler-guard.ts';
import {bunnyRequest} from '../fixtures.ts';

const whoRequest = bunnyRequest({action: 'who'});

const detailedRequest = bunnyRequest({
  recapPreference: {recapDepth: 'detailed', languageComplexity: 'standard'},
  cues: [
    {id: '3', start: 16, end: 29, text: 'Bunny stretches in the sunshine.', recap: 'Bunny stretches in the sunshine.', entities: ['Bunny']},
    {id: '4', start: 29, end: 46, text: 'A butterfly circles Bunny as he picks up an apple.', recap: 'A butterfly circles Bunny as he picks up an apple.', entities: ['Bunny']},
    {id: '5', start: 46, end: 52, text: 'Three animals watch Bunny from the grass.', recap: 'Three animals watch Bunny from the grass.', entities: ['Frank', 'Rinky', 'Gimera']},
  ],
  characters: {Bunny: 'a big, gentle rabbit', Frank: 'a flying squirrel', Rinky: 'a squirrel', Gimera: 'a chinchilla'},
  futureOnlyEntities: [],
});

describe('enforceSpoilerBoundary', () => {
  it('gives the model a safety margin below the non-negotiable TV-card maximum', () => {
    assert.equal(modelWordTargetFor(bunnyRequest()), 16);
    assert.equal(modelWordTargetFor(whoRequest), 24);
    assert.equal(
      modelWordTargetFor(bunnyRequest({recapPreference: {recapDepth: 'quick', languageComplexity: 'standard'}})),
      8,
    );
    assert.equal(modelWordTargetFor(detailedRequest), 30);
    assert.equal(minimumWordsFor(detailedRequest), 22);
    assert.deepEqual(requiredDetailedCueIds(detailedRequest), ['3', '4', '5']);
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

  it('rejects a detailed recap that is shorter than its semantic contract', () => {
    const result = enforceSpoilerBoundary(
      {answer: 'Three animals watch Bunny from the grass.', groundedCueIds: ['3', '4', '5']},
      detailedRequest,
    );
    assert.equal(result.rejectedBecause, 'too_short');
    assert.equal(result.confidence, 'fallback');
  });

  it('accepts a detailed recap only when it names the required watched evidence', () => {
    const answer = 'Three small animals watch Bunny from the grass. Earlier, Bunny wakes, stretches in sunshine, follows a butterfly, and picks up an apple in the meadow.';
    const accepted = enforceSpoilerBoundary(
      {answer, groundedCueIds: ['3', '4', '5'], confidence: 'high'},
      detailedRequest,
    );
    assert.deepEqual(accepted, {answer, confidence: 'high', spoilerSafe: true});

    const rejected = enforceSpoilerBoundary(
      {answer, groundedCueIds: ['4', '5']},
      detailedRequest,
    );
    assert.equal(rejected.rejectedBecause, 'insufficient_timeline_coverage');
  });

  it('rejects a detailed recap that does not contain at least two sentences', () => {
    const answer = 'Three small animals watch Bunny from the grass while Bunny wakes, stretches in sunshine, follows a butterfly, and picks up an apple in the meadow today.';
    const result = enforceSpoilerBoundary({answer, groundedCueIds: ['3', '4', '5']}, detailedRequest);
    assert.equal(result.rejectedBecause, 'invalid_detailed_format');
  });

  it('tolerates a third complete sentence when the model otherwise meets the detailed contract', () => {
    const answer = 'Three small animals watch Bunny from the grass. Earlier, Bunny wakes and stretches in sunshine. A butterfly circles him as he picks up an apple.';
    assert.equal(
      enforceSpoilerBoundary({answer, groundedCueIds: ['3', '4', '5']}, detailedRequest).rejectedBecause,
      undefined,
    );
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

  it('keeps the leading whole sentences of an over-long recap that fit the card', () => {
    const kept =
      'Three animals watch Bunny from the grass while he wanders across the meadow. Earlier a butterfly circled him as he picked up an apple.';
    const answer = `${kept} He had stretched in the sunshine and smiled at the flowers.`;
    const result = enforceSpoilerBoundary({answer, confidence: 'high', groundedCueIds: ['5', '4', '3']}, detailedRequest);
    assert.equal(result.confidence, 'high');
    assert.equal(result.answer, kept);
  });

  it('still rejects a trimmed recap that falls below the minimum or keeps a future name', () => {
    assert.equal(
      enforceSpoilerBoundary(
        {
          answer:
            'Three animals watch Bunny. Earlier a butterfly circled him in the warm sunshine as he picked up a shiny red apple and wandered slowly across the wide green meadow before noon today.',
          groundedCueIds: ['5', '4', '3'],
        },
        detailedRequest,
      ).rejectedBecause,
      'too_short',
    );
    assert.equal(
      enforceSpoilerBoundary(
        {
          answer:
            'Bunny wakes up and Frank waits nearby in the trees. He stretches and smiles in the warm morning sunshine. Then he wanders slowly across the wide green meadow.',
        },
        bunnyRequest(),
      ).rejectedBecause,
      'future_entity',
    );
  });

  it('renders a validated "Who\'s that?" answer in one fixed TV format', () => {
    const group = bunnyRequest({
      action: 'who',
      cues: [{start: 46, end: 52, text: 'Frank, Rinky and Gimera watch Bunny.', entities: ['Frank', 'Rinky', 'Gimera']}],
      characters: {Frank: 'a flying squirrel', Rinky: 'a squirrel', Gimera: 'a chinchilla'},
      futureOnlyEntities: [],
    });
    const result = enforceSpoilerBoundary(
      {answer: 'Frank a flying squirrel; Rinky a squirrel; Gimera a chinchilla;', confidence: 'high'},
      group,
    );
    assert.equal(result.confidence, 'high');
    assert.equal(result.answer, 'Frank is a flying squirrel. Rinky is a squirrel. Gimera is a chinchilla.');
  });
});

describe('safeFallback', () => {
  it('uses the reviewed catch-up text for recap', () => {
    assert.equal(safeFallback(bunnyRequest()), 'Bunny just woke up. Nothing important has happened yet.');
  });

  it('uses several watched cues when the detailed model answer is rejected', () => {
    const answer = safeFallback(detailedRequest);
    assert.match(answer, /Three animals watch Bunny/);
    assert.match(answer, /butterfly/i);
    assert.ok(answer.split(/\s+/).length <= 30);
    assert.match(answer, /[.!?]$/);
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
