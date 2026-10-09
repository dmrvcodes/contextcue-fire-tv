import type {APIGatewayProxyEvent} from 'aws-lambda';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import type {GenerateContextCue} from '../../src/application/generate-context-cue.ts';
import type {LoadContextRequest} from '../../src/application/load-context-request.ts';
import {UpstreamError, type UpstreamFailure} from '../../src/domain/context.errors.ts';
import {createHandler} from '../../src/http/handler.ts';
import {recordingLogger} from '../fixtures.ts';

const validBody = {
  action: 'recap',
  assetId: 'contextcue-demo',
  boundary: 20,
};

const loadContextRequest: LoadContextRequest = async request => ({
  action: request.action,
  boundary: request.boundary,
  cues: [{start: 5, end: 16.5, text: 'Bunny wakes up.', recap: 'Bunny wakes up.', entities: ['Bunny']}],
  characters: {Bunny: 'a big, gentle rabbit'},
  futureOnlyEntities: ['Frank'],
  ...(request.viewer ? {viewer: request.viewer} : {}),
  ...(request.recapFeedback ? {recapFeedback: request.recapFeedback} : {}),
});

const event = (body: unknown, overrides: Partial<APIGatewayProxyEvent> = {}) =>
  ({
    body: typeof body === 'string' ? body : JSON.stringify(body),
    isBase64Encoded: false,
    requestContext: {requestId: 'req-123'},
    ...overrides,
  }) as unknown as APIGatewayProxyEvent;

const answering: GenerateContextCue = async request => ({
  answer: 'Bunny is up.',
  confidence: 'high',
  spoilerSafe: true,
  boundary: request.boundary,
  sourceCueCount: request.cues.length,
  modelInvoked: true,
});

const failing =
  (error: unknown): GenerateContextCue =>
  async () => {
    throw error;
  };

const handlerWith = (generateContextCue: GenerateContextCue) => {
  const {logger, lines} = recordingLogger();
  return {handler: createHandler({generateContextCue, loadContextRequest, logger, modelId: 'test-model'}), lines};
};

describe('context handler', () => {
  it('answers 200 with the request id in the header, body and log', async () => {
    const {handler, lines} = handlerWith(answering);
    const response = await handler(event(validBody));
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers?.['x-request-id'], 'req-123');
    assert.deepEqual(JSON.parse(response.body), {
      answer: 'Bunny is up.',
      confidence: 'high',
      spoilerSafe: true,
      boundary: 20,
      sourceCueCount: 1,
      model: 'test-model',
      requestId: 'req-123',
    });
    assert.equal(lines[0].event, 'context_cue_served');
    assert.equal(lines[0].requestId, 'req-123');
    assert.equal(lines[0].level, 'info');
  });

  it('decodes base64 bodies', async () => {
    const {handler} = handlerWith(answering);
    const body = Buffer.from(JSON.stringify(validBody)).toString('base64');
    assert.equal((await handler(event(body, {isBase64Encoded: true}))).statusCode, 200);
  });

  it('answers 400 for a body that is not JSON', async () => {
    const {handler} = handlerWith(answering);
    const response = await handler(event('{not json'));
    assert.equal(response.statusCode, 400);
    assert.equal(JSON.parse(response.body).error.code, 'malformed_json');
  });

  it('answers 422 with the validation issues', async () => {
    const {handler, lines} = handlerWith(answering);
    const response = await handler(event({...validBody, action: 'spoil'}));
    assert.equal(response.statusCode, 422);
    const {error} = JSON.parse(response.body);
    assert.equal(error.code, 'invalid_request');
    assert.equal(error.requestId, 'req-123');
    assert.deepEqual(
      error.issues.map((issue: {path: string}) => issue.path),
      ['action'],
    );
    assert.equal(lines[0].level, 'warn');
  });

  for (const [failure, status, code] of [
    ['throttled', 429, 'upstream_throttled'],
    ['timeout', 504, 'upstream_timeout'],
    ['unavailable', 502, 'upstream_unavailable'],
  ] as [UpstreamFailure, number, string][]) {
    it(`answers ${status} when the model provider is ${failure}`, async () => {
      const {handler, lines} = handlerWith(failing(new UpstreamError(failure)));
      const response = await handler(event(validBody));
      assert.equal(response.statusCode, status);
      assert.equal(JSON.parse(response.body).error.code, code);
      assert.equal(lines[0].level, status === 429 ? 'warn' : 'error');
    });
  }

  it('asks the client to retry after throttling', async () => {
    const {handler} = handlerWith(failing(new UpstreamError('throttled')));
    assert.equal((await handler(event(validBody))).headers?.['retry-after'], '1');
  });

  it('answers 500 for unexpected errors without leaking details', async () => {
    const {handler, lines} = handlerWith(failing(new TypeError('secret internal detail')));
    const response = await handler(event(validBody));
    assert.equal(response.statusCode, 500);
    assert.doesNotMatch(response.body, /secret internal detail/);
    assert.equal(lines[0].event, 'context_cue_failed');
    assert.equal(lines[0].error, 'secret internal detail');
  });
});
