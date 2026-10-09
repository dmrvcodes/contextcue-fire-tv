import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {createS3CueManifestStore} from '../../src/infrastructure/s3-cue-manifest-store.ts';
import {recordingLogger} from '../fixtures.ts';

const manifest = {
  schemaVersion: 1,
  assetId: 'demo',
  generatedAt: '2026-10-10T10:00:00.000Z',
  pipeline: {
    name: 'ContextCue Cue Generation Pipeline',
    modelId: 'test-model',
    sourceFormat: 'webvtt',
    generationMode: 'bounded-per-segment',
  },
  characters: {Bunny: 'a rabbit'},
  cues: [
    {
      id: 'one',
      start: 0,
      end: 5,
      text: 'Bunny wakes.',
      recap: 'Bunny wakes up.',
      entities: ['Bunny'],
      source: {vttCueIds: ['one'], sourceTextSha256: 'a'.repeat(64)},
    },
  ],
};

describe('S3 cue manifest store', () => {
  it('loads and validates a manifest once, then uses a warm-container cache', async () => {
    const commands: unknown[] = [];
    const {logger} = recordingLogger();
    const store = createS3CueManifestStore({
      bucket: 'private-cues',
      logger,
      s3: {
        async send(command) {
          commands.push(command);
          return {Body: {transformToString: async () => JSON.stringify(manifest)}} as never;
        },
      },
    });
    assert.equal((await store.read('demo')).cues.length, 1);
    assert.equal((await store.read('demo')).assetId, 'demo');
    assert.equal(commands.length, 1);
  });

  it('maps an absent object to a safe manifest-not-found error', async () => {
    const {logger} = recordingLogger();
    const store = createS3CueManifestStore({
      bucket: 'private-cues',
      logger,
      s3: {
        async send() {
          const error = new Error('missing');
          error.name = 'NoSuchKey';
          throw error;
        },
      },
    });
    await assert.rejects(store.read('unknown'), {name: 'CueManifestNotFoundError'});
  });
});
