import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {buildCueManifest, entitiesForCue} from '../../src/pipeline/cue-manifest-builder.ts';
import {parseWebVtt} from '../../src/pipeline/webvtt.ts';

const vtt = `WEBVTT\n\nfirst\n00:00:00.000 --> 00:00:05.000\nBunny wakes up.\n\nsecond\n00:00:05.000 --> 00:00:10.000\nThe squirrels watch Bunny.`;

const catalog = {
  Bunny: {description: 'a rabbit', aliases: ['rabbit']},
  Rinky: {description: 'a squirrel', aliases: ['squirrel', 'squirrels']},
};

describe('WebVTT cue ingest', () => {
  it('normalizes markup while preserving timestamps and producer cue ids', () => {
    assert.deepEqual(
      parseWebVtt('WEBVTT\n\nA\n00:00:01.000 --> 00:00:02.500 align:start\n<v narrator>Bunny</v> &amp; Rinky'),
      [{id: 'A', start: 1, end: 2.5, text: 'Bunny & Rinky'}],
    );
  });

  it('rejects overlapping source segments instead of silently reordering them', () => {
    assert.throws(
      () => parseWebVtt('WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nOne\n\n00:00:04.000 --> 00:00:06.000\nTwo'),
      /overlaps/,
    );
  });
});

describe('buildCueManifest', () => {
  it('calls the generator once per bounded source segment with no future text', async () => {
    const inputs: string[] = [];
    const manifest = await buildCueManifest({
      assetId: 'demo',
      vtt,
      characters: catalog,
      generatedAt: '2026-10-10T10:00:00.000Z',
      generator: {
        modelId: 'test-model',
        async generate(cue) {
          inputs.push(cue.text);
          return `Summary: ${cue.text}`;
        },
      },
    });
    assert.deepEqual(inputs, ['Bunny wakes up.', 'The squirrels watch Bunny.']);
    assert.equal(manifest.pipeline.generationMode, 'bounded-per-segment');
    assert.deepEqual(manifest.cues[0].entities, ['Bunny']);
    assert.deepEqual(manifest.cues[1].entities, ['Bunny', 'Rinky']);
    assert.equal(manifest.cues[0].source.vttCueIds[0], 'first');
    assert.match(manifest.cues[0].source.sourceTextSha256, /^[a-f0-9]{64}$/);
  });

  it('uses approved catalog aliases for entities rather than model-selected names', () => {
    assert.deepEqual(entitiesForCue('A squirrel watches the rabbit.', catalog), ['Bunny', 'Rinky']);
  });

  it('uses reviewed timed visibility annotations when a cue mentions someone outside the frame', async () => {
    const manifest = await buildCueManifest({
      assetId: 'demo',
      vtt,
      characters: catalog,
      visibleEntitiesByCueId: {first: ['Bunny'], second: ['Rinky']},
      generatedAt: '2026-10-10T10:00:00.000Z',
      generator: {modelId: 'test-model', async generate(cue) { return cue.text; }},
    });

    assert.deepEqual(manifest.cues[1].entities, ['Rinky']);
  });

  it('rejects incomplete timed visibility annotations', async () => {
    await assert.rejects(
      buildCueManifest({
        assetId: 'demo',
        vtt,
        characters: catalog,
        visibleEntitiesByCueId: {first: ['Bunny']},
        generatedAt: '2026-10-10T10:00:00.000Z',
        generator: {modelId: 'test-model', async generate(cue) { return cue.text; }},
      }),
      /cover every source cue exactly once/,
    );
  });
});
