import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {createGenerateContextCue} from '../../src/application/generate-context-cue.ts';
import type {ContextGenerator} from '../../src/application/ports.ts';
import {UpstreamError} from '../../src/domain/context.errors.ts';
import type {CandidateAnswer} from '../../src/domain/context.types.ts';
import {bunnyRequest} from '../fixtures.ts';

const generatorReturning = (candidate: CandidateAnswer | undefined): ContextGenerator & {calls: number} => {
  const generator = {
    modelId: 'test-model',
    calls: 0,
    async generate() {
      generator.calls += 1;
      return candidate;
    },
  };
  return generator;
};

describe('GenerateContextCue', () => {
  it('returns the guarded model answer with its provenance', async () => {
    const generate = createGenerateContextCue({
      generator: generatorReturning({answer: 'Bunny is up.', confidence: 'high'}),
    });
    assert.deepEqual(await generate(bunnyRequest()), {
      answer: 'Bunny is up.',
      confidence: 'high',
      spoilerSafe: true,
      boundary: 54,
      sourceCueCount: 1,
      modelInvoked: true,
    });
  });

  it('replaces a spoiler from the model with the reviewed answer', async () => {
    const generate = createGenerateContextCue({generator: generatorReturning({answer: 'Frank is coming.'})});
    const result = await generate(bunnyRequest());
    assert.equal(result.rejectedBecause, 'future_entity');
    assert.doesNotMatch(result.answer, /Frank/);
  });

  it('does not call the model before anything has been watched', async () => {
    const generator = generatorReturning({answer: 'unused'});
    const result = await createGenerateContextCue({generator})(bunnyRequest({cues: []}));
    assert.equal(generator.calls, 0);
    assert.equal(result.modelInvoked, false);
    assert.equal(result.confidence, 'fallback');
  });

  it('lets provider failures through so the HTTP layer can report them', async () => {
    const generate = createGenerateContextCue({
      generator: {
        modelId: 'test-model',
        async generate() {
          throw new UpstreamError('throttled');
        },
      },
    });
    await assert.rejects(generate(bunnyRequest()), UpstreamError);
  });
});
