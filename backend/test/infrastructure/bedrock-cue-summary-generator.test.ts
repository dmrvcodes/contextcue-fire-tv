import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {parseGeneratedCueSummary} from '../../src/infrastructure/bedrock-cue-summary-generator.ts';

describe('Bedrock cue summary contract', () => {
  it('extracts only a valid JSON summary from model chatter', () => {
    assert.equal(
      parseGeneratedCueSummary('analysis omitted\n{"summary":"Bunny wakes up outside the burrow."}'),
      'Bunny wakes up outside the burrow.',
    );
  });

  it('rejects output outside the persisted manifest contract', () => {
    assert.throws(() => parseGeneratedCueSummary('{"answer":"not allowed"}'), /valid JSON summary/);
  });
});
