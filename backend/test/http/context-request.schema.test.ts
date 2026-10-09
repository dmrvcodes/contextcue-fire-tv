import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {RequestValidationError} from '../../src/domain/context.errors.ts';
import {LIMITS, parseContextRequest} from '../../src/http/context-request.schema.ts';

const issuesOf = (input: unknown) => {
  try {
    parseContextRequest(input);
  } catch (error) {
    assert.ok(error instanceof RequestValidationError);
    return error.issues.map(issue => issue.path);
  }
  assert.fail('expected a validation error');
};

describe('parseContextRequest', () => {
  it('accepts only an asset id and playback boundary as programme-context inputs', () => {
    const request = parseContextRequest({
      action: 'recap',
      assetId: 'contextcue-demo',
      boundary: 20,
      // These client-supplied fields are intentionally not part of the output.
      cues: [{start: 10, end: 20, text: 'untrusted'}],
      characters: {Injected: 'untrusted'},
      futureOnlyEntities: ['Injected'],
    });
    assert.deepEqual(request, {action: 'recap', assetId: 'contextcue-demo', boundary: 20});
  });

  it('reports every problem with the path to the field', () => {
    assert.deepEqual(
      issuesOf({
        action: 'spoil',
        boundary: -1,
        assetId: '../future-cues',
      }),
      ['action', 'boundary', 'assetId'],
    );
  });

  it('rejects anything that is not an object', () => {
    assert.deepEqual(issuesOf([]), ['$']);
    assert.deepEqual(issuesOf('recap'), ['$']);
  });

  it(`rejects asset ids longer than ${LIMITS.maxAssetIdLength} characters`, () => {
    assert.deepEqual(
      issuesOf({action: 'recap', boundary: 0, assetId: `a${'b'.repeat(LIMITS.maxAssetIdLength)}`}),
      ['assetId'],
    );
  });

  it('accepts an opaque viewing session and bounded recap feedback', () => {
    const request = parseContextRequest({
      action: 'recap',
      assetId: 'contextcue-demo',
      boundary: 10,
      viewer: {actorId: 'viewer-a1', sessionId: 'session-a1'},
      recapFeedback: 'more_context',
    });
    assert.deepEqual(request.viewer, {actorId: 'viewer-a1', sessionId: 'session-a1'});
    assert.equal(request.recapFeedback, 'more_context');
  });

  it('rejects feedback for character lookup or without a valid session', () => {
    assert.deepEqual(
      issuesOf({action: 'who', assetId: 'contextcue-demo', boundary: 10, recapFeedback: 'shorter'}),
      ['recapFeedback', 'viewer'],
    );
  });
});
