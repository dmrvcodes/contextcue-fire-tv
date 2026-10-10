import {ModelThrottledError} from '@strands-agents/sdk';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {bunnyRequest} from '../fixtures.ts';
import {
  isProviderCapacityError,
  MIN_RETRY_BUDGET_MS,
  parseTemporalAgentCompletion,
  toTemporalAgentUpstreamError,
  withCapacityRetry,
} from '../../src/infrastructure/strands-temporal-agent.ts';

// The SDK wraps the AWS error, as observed in production logs.
const capacityError = () =>
  new Error('Model provider unavailable', {
    cause: Object.assign(new Error('Service capacity limit has been reached.'), {
      name: 'ServiceUnavailableException',
    }),
  });

const clock = (...readings: number[]) => () => readings.shift() ?? 0;

describe('Strands temporal agent completion', () => {
  it('accepts structured output only after the action-specific temporal tool ran', () => {
    const parsed = parseTemporalAgentCompletion(bunnyRequest(), {
      stopReason: 'endTurn',
      text: '{"answer":"Bunny is awake.","confidence":"high"}',
      audit: {watchedTimelineReads: 1, visibleCharacterReads: 0},
    });

    assert.deepEqual(parsed, {candidate: {answer: 'Bunny is awake.', confidence: 'high'}});
  });

  it('rejects an answer when the model skipped the required safe tool', () => {
    const parsed = parseTemporalAgentCompletion(bunnyRequest({action: 'who'}), {
      stopReason: 'endTurn',
      text: '{"answer":"Bunny is on screen.","confidence":"high"}',
      audit: {watchedTimelineReads: 1, visibleCharacterReads: 0},
    });

    assert.deepEqual(parsed, {rejection: 'required_tool_not_used'});
  });

  it('rejects a timed-out or budget-exhausted loop even if it has partial text', () => {
    const parsed = parseTemporalAgentCompletion(bunnyRequest(), {
      stopReason: 'limitTurns',
      text: '{"answer":"Bunny is awake.","confidence":"high"}',
      audit: {watchedTimelineReads: 1, visibleCharacterReads: 0},
    });

    assert.deepEqual(parsed, {rejection: 'incomplete'});
  });
});

describe('Strands temporal agent errors', () => {
  it('maps the SDK throttling error to the established HTTP error contract', () => {
    assert.equal(toTemporalAgentUpstreamError(new ModelThrottledError('slow down')).failure, 'throttled');
  });

  it('maps an AWS timeout nested by the SDK to a gateway timeout', () => {
    const cause = Object.assign(new Error('timed out'), {name: 'ModelTimeoutException'});
    const wrapped = new Error('agent failed', {cause});
    assert.equal(toTemporalAgentUpstreamError(wrapped).failure, 'timeout');
  });

  it('recognises nested Bedrock capacity exhaustion but not throttling', () => {
    assert.equal(isProviderCapacityError(capacityError()), true);
    assert.equal(isProviderCapacityError(new ModelThrottledError('slow down')), false);
  });
});

describe('Strands temporal agent capacity retry', () => {
  it('retries once with the remaining budget after a capacity error', async () => {
    const budgets: number[] = [];
    const result = await withCapacityRetry(
      async budgetMs => {
        budgets.push(budgetMs);
        if (budgets.length === 1) throw capacityError();
        return 'answer';
      },
      {timeoutMs: 5500, now: clock(0, 1500)},
    );

    assert.equal(result, 'answer');
    assert.deepEqual(budgets, [5500, 4000]);
  });

  it('does not retry account throttling', async () => {
    let attempts = 0;
    await assert.rejects(
      withCapacityRetry(
        async () => {
          attempts += 1;
          throw new ModelThrottledError('slow down');
        },
        {timeoutMs: 5500, now: clock(0, 100)},
      ),
      ModelThrottledError,
    );
    assert.equal(attempts, 1);
  });

  it('does not retry when the remaining budget cannot fit another model round-trip', async () => {
    let attempts = 0;
    await assert.rejects(
      withCapacityRetry(
        async () => {
          attempts += 1;
          throw capacityError();
        },
        {timeoutMs: 5500, now: clock(0, 5500 - MIN_RETRY_BUDGET_MS + 1)},
      ),
      /Model provider unavailable/,
    );
    assert.equal(attempts, 1);
  });

  it('surfaces the second failure instead of retrying again', async () => {
    let attempts = 0;
    await assert.rejects(
      withCapacityRetry(
        async () => {
          attempts += 1;
          throw capacityError();
        },
        {timeoutMs: 5500, now: clock(0, 1000)},
      ),
      /Model provider unavailable/,
    );
    assert.equal(attempts, 2);
  });
});
