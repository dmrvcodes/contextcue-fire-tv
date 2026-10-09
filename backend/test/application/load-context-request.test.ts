import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {contextRequestFromManifest} from '../../src/application/load-context-request.ts';
import type {CueManifest} from '../../src/domain/cue-manifest.ts';

const manifest: CueManifest = {
  schemaVersion: 1,
  assetId: 'demo',
  generatedAt: '2026-10-10T10:00:00.000Z',
  pipeline: {
    name: 'ContextCue Cue Generation Pipeline',
    modelId: 'test-model',
    sourceFormat: 'webvtt',
    generationMode: 'bounded-per-segment',
  },
  characters: {Bunny: 'a rabbit', Frank: 'a flying squirrel'},
  cues: [
    {
      id: 'one',
      start: 0,
      end: 10,
      text: 'Bunny wakes.',
      recap: 'Bunny wakes up.',
      entities: ['Bunny'],
      source: {vttCueIds: ['one'], sourceTextSha256: '1'.repeat(64)},
    },
    {
      id: 'two',
      start: 10,
      end: 20,
      text: 'Frank arrives.',
      recap: 'Frank arrives.',
      entities: ['Frank'],
      source: {vttCueIds: ['two'], sourceTextSha256: '2'.repeat(64)},
    },
  ],
};

describe('contextRequestFromManifest', () => {
  it('derives model context solely from the manifest prefix at the playback boundary', () => {
    const request = contextRequestFromManifest({assetId: 'demo', action: 'recap', boundary: 9.9}, manifest);
    assert.deepEqual(request.cues.map(cue => cue.id), ['one']);
    assert.deepEqual(request.characters, {Bunny: 'a rabbit'});
    assert.deepEqual(request.futureOnlyEntities, ['Frank']);
  });

  it('includes a cue exactly when its start equals the playback boundary', () => {
    const request = contextRequestFromManifest({assetId: 'demo', action: 'who', boundary: 10}, manifest);
    assert.deepEqual(request.cues.map(cue => cue.id), ['one', 'two']);
    assert.deepEqual(request.characters, {Bunny: 'a rabbit', Frank: 'a flying squirrel'});
    assert.deepEqual(request.futureOnlyEntities, []);
  });

  it('does not allow one title id to resolve another title manifest', () => {
    assert.throws(
      () => contextRequestFromManifest({assetId: 'other', action: 'recap', boundary: 0}, manifest),
      /does not match/,
    );
  });
});
