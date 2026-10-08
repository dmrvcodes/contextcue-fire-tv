import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {RequestValidationError} from '../../src/domain/context.errors.ts';
import {LIMITS, parseContextRequest} from '../../src/http/context-request.schema.ts';

const cue = (start: number, entities: string[] = []) => ({
  start,
  end: start + 5,
  text: `Scene at ${start}`,
  entities,
});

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
  it('keeps only cues at or before the boundary, newest last', () => {
    const request = parseContextRequest({
      action: 'recap',
      boundary: 20,
      cues: [cue(10), cue(0), cue(30)],
    });
    assert.deepEqual(
      request.cues.map(({start}) => start),
      [0, 10],
    );
    assert.deepEqual(request.futureOnlyEntities, []);
  });

  it(`sends at most ${LIMITS.cuesSentToModel} recent cues to the model`, () => {
    const request = parseContextRequest({
      action: 'recap',
      boundary: 1000,
      cues: Array.from({length: 20}, (_, index) => cue(index * 10)),
    });
    assert.equal(request.cues.length, LIMITS.cuesSentToModel);
    assert.equal(request.cues[0].start, 80);
  });

  it('keeps character notes only for characters already seen', () => {
    const request = parseContextRequest({
      action: 'who',
      boundary: 20,
      cues: [cue(10, ['Bunny']), cue(46, ['Frank'])],
      characters: {Bunny: 'a rabbit', Frank: 'a flying squirrel'},
    });
    assert.deepEqual(request.characters, {Bunny: 'a rabbit'});
  });

  it('truncates long text instead of rejecting it', () => {
    const request = parseContextRequest({
      action: 'recap',
      boundary: 10,
      cues: [{...cue(0), text: 'x'.repeat(2000)}],
    });
    assert.equal(request.cues[0].text.length, LIMITS.maxTextLength);
  });

  it('reports every problem with the path to the field', () => {
    assert.deepEqual(
      issuesOf({
        action: 'spoil',
        boundary: -1,
        cues: [cue(0), {start: 'soon', end: 1, text: ''}],
        futureOnlyEntities: 'Frank',
      }),
      ['action', 'boundary', 'cues[1].start', 'cues[1].text', 'futureOnlyEntities'],
    );
  });

  it('rejects anything that is not an object', () => {
    assert.deepEqual(issuesOf([]), ['$']);
    assert.deepEqual(issuesOf('recap'), ['$']);
  });

  it(`rejects more than ${LIMITS.maxCues} cues`, () => {
    assert.deepEqual(
      issuesOf({action: 'recap', boundary: 0, cues: Array.from({length: 41}, () => cue(0))}),
      ['cues'],
    );
  });

  it('accepts an opaque viewing session and bounded recap feedback', () => {
    const request = parseContextRequest({
      action: 'recap',
      boundary: 10,
      cues: [cue(0)],
      viewer: {actorId: 'viewer-a1', sessionId: 'session-a1'},
      recapFeedback: 'more_context',
    });
    assert.deepEqual(request.viewer, {actorId: 'viewer-a1', sessionId: 'session-a1'});
    assert.equal(request.recapFeedback, 'more_context');
  });

  it('rejects feedback for character lookup or without a valid session', () => {
    assert.deepEqual(
      issuesOf({action: 'who', boundary: 10, cues: [cue(0)], recapFeedback: 'shorter'}),
      ['recapFeedback', 'viewer'],
    );
  });
});
