import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {applyRecapFeedback, recapStyleInstruction, recapWordLimit} from '../../src/domain/viewer-preferences.ts';

describe('viewer recap preferences', () => {
  it('turns explicit remote feedback into a bounded, composable profile', () => {
    const detailed = applyRecapFeedback(undefined, 'more_context');
    const simpleDetailed = applyRecapFeedback(detailed, 'simpler');

    assert.deepEqual(simpleDetailed, {recapDepth: 'detailed', languageComplexity: 'simple'});
    assert.equal(recapWordLimit(simpleDetailed), 30);
    assert.match(recapStyleInstruction(simpleDetailed), /plain everyday words/i);
  });

  it('keeps short recaps inside the TV-card word budget', () => {
    assert.equal(recapWordLimit(applyRecapFeedback(undefined, 'shorter')), 14);
  });
});
