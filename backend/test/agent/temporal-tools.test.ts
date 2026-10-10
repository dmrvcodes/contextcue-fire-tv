import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  createTemporalTools,
  usedRequiredTemporalTool,
} from '../../src/agent/temporal-tools.ts';
import {bunnyRequest} from '../fixtures.ts';

describe('ContextCue temporal tools', () => {
  it('exposes only reviewed cues at or before the boundary', async () => {
    const request = bunnyRequest({
      cues: [
        ...bunnyRequest().cues,
        {start: 70, end: 75, text: 'Frank appears later.', entities: ['Frank']},
      ],
    });
    const {tools, audit} = createTemporalTools(request);

    const timeline = await tools[0].invoke({});

    assert.deepEqual(timeline, {
      playbackBoundarySeconds: 54,
      currentMoment: 'Bunny wakes up and climbs out of his burrow.',
      reviewedStorySoFar: 'Bunny just woke up. Nothing important has happened yet.',
      cues: [
        {
          start: 5,
          end: 16.5,
          text: 'Bunny wakes up and climbs out of his burrow.',
          recap: 'Bunny just woke up. Nothing important has happened yet.',
          entities: ['Bunny'],
        },
      ],
    });
    assert.equal(audit.watchedTimelineReads, 1);
    assert.equal(usedRequiredTemporalTool('recap', audit), true);
    assert.equal(usedRequiredTemporalTool('who', audit), false);
  });

  it('exposes only characters in the latest watched cue, never future-only names', async () => {
    const {tools, audit} = createTemporalTools(bunnyRequest({action: 'who'}));

    const characters = await tools[1].invoke({});

    assert.deepEqual(characters, {
      playbackBoundarySeconds: 54,
      latestCueRange: {start: 5, end: 16.5},
      characters: [{name: 'Bunny', description: 'a big, gentle rabbit'}],
    });
    assert.equal(JSON.stringify(characters).includes('Frank'), false);
    assert.equal(JSON.stringify(characters).includes('wakes up'), false);
    assert.equal(audit.visibleCharacterReads, 1);
    assert.equal(usedRequiredTemporalTool('who', audit), true);
  });
});
