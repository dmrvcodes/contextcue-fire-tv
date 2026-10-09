import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {buildPrompt, parseCandidate} from '../../src/infrastructure/context-prompt.ts';
import {bunnyRequest} from '../fixtures.ts';

describe('buildPrompt', () => {
  const prompt = buildPrompt(bunnyRequest());

  it('states the playback boundary', () => {
    assert.match(prompt, /Playback boundary: 54 seconds/);
  });

  it('includes the latest cue, who is on screen and the reviewed summary', () => {
    assert.match(prompt, /Latest cue:\n\[5-16\.5\] Bunny wakes up .* \(on screen: Bunny\)/);
    assert.match(prompt, /Reviewed summary of the story so far:\nBunny just woke up\./);
    assert.match(prompt, /- Bunny: a big, gentle rabbit/);
  });

  it('never names a future-only character', () => {
    for (const name of ['Frank', 'Rinky', 'Gimera']) {
      assert.doesNotMatch(prompt, new RegExp(name));
    }
  });
});

describe('parseCandidate', () => {
  it('reads fenced JSON', () => {
    assert.deepEqual(parseCandidate('```json\n{"answer":"Safe","confidence":"high"}\n```'), {
      answer: 'Safe',
      confidence: 'high',
    });
  });

  it('reads the final JSON object after a model reasoning tag', () => {
    assert.deepEqual(
      parseCandidate(
        '<thinking>Use the watched timeline only.</thinking>\n{"answer":"Bunny is awake.","confidence":"high"}',
      ),
      {answer: 'Bunny is awake.', confidence: 'high'},
    );
  });

  it('drops a confidence outside the agreed levels', () => {
    assert.deepEqual(parseCandidate('{"answer":"Safe","confidence":"certain"}'), {answer: 'Safe'});
  });

  it('preserves model-declared cue grounding only when every id is a string', () => {
    assert.deepEqual(
      parseCandidate('{"answer":"Safe","confidence":"high","groundedCueIds":["3","4","5"]}'),
      {answer: 'Safe', confidence: 'high', groundedCueIds: ['3', '4', '5']},
    );
    assert.equal(parseCandidate('{"answer":"Safe","groundedCueIds":[3]}'), undefined);
  });

  it('rejects prose and the wrong shape', () => {
    assert.equal(parseCandidate('Bunny is waking up.'), undefined);
    assert.equal(parseCandidate('{"answer":42}'), undefined);
    assert.equal(parseCandidate('null'), undefined);
  });
});
