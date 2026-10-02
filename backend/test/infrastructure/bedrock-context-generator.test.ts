import type {ConverseCommand, ConverseCommandOutput} from '@aws-sdk/client-bedrock-runtime';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {UpstreamError} from '../../src/domain/context.errors.ts';
import {
  createBedrockContextGenerator,
  type ConverseClient,
} from '../../src/infrastructure/bedrock-context-generator.ts';
import {bunnyRequest, recordingLogger} from '../fixtures.ts';

const reply = (text: string) =>
  ({output: {message: {role: 'assistant', content: [{text}]}}}) as ConverseCommandOutput;

const awsError = (name: string) => Object.assign(new Error(name), {name});

const generatorWith = (send: ConverseClient['send']) => {
  const {logger, lines} = recordingLogger();
  const generator = createBedrockContextGenerator({
    client: {send},
    modelId: 'test-model',
    timeoutMs: 1000,
    logger,
  });
  return {generator, lines};
};

describe('createBedrockContextGenerator', () => {
  it('sends the boundary-safe prompt to the configured model with a time budget', async () => {
    const calls: {command: ConverseCommand; signal?: AbortSignal}[] = [];
    const {generator} = generatorWith(async (command, options) => {
      calls.push({command, signal: options?.abortSignal});
      return reply('{"answer":"Bunny is up.","confidence":"high"}');
    });

    assert.deepEqual(await generator.generate(bunnyRequest()), {answer: 'Bunny is up.', confidence: 'high'});
    assert.equal(calls[0].command.input.modelId, 'test-model');
    assert.match(String(calls[0].command.input.messages?.[0].content?.[0].text), /Playback boundary: 54/);
    assert.ok(calls[0].signal instanceof AbortSignal);
  });

  it('logs and returns undefined when the model does not reply with the agreed JSON', async () => {
    const {generator, lines} = generatorWith(async () => reply('Sure! Bunny is up.'));
    assert.equal(await generator.generate(bunnyRequest()), undefined);
    assert.equal(lines[0].event, 'model_output_unparseable');
  });

  for (const [name, failure] of [
    ['ThrottlingException', 'throttled'],
    ['ServiceQuotaExceededException', 'throttled'],
    ['AbortError', 'timeout'],
    ['ModelTimeoutException', 'timeout'],
    ['AccessDeniedException', 'unavailable'],
    ['ServiceUnavailableException', 'unavailable'],
  ] as const) {
    it(`maps ${name} to an upstream ${failure} failure`, async () => {
      const {generator} = generatorWith(async () => {
        throw awsError(name);
      });
      await assert.rejects(
        generator.generate(bunnyRequest()),
        (error: unknown) => error instanceof UpstreamError && error.failure === failure,
      );
    });
  }
});
