import {ModelThrottledError} from '@strands-agents/sdk';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {bunnyRequest} from '../fixtures.ts';
import {
  parseTemporalAgentCompletion,
  toTemporalAgentUpstreamError,
} from '../../src/infrastructure/strands-temporal-agent.ts';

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
});
