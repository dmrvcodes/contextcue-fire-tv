import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  newestViewerPreference,
  preferenceFromMemoryPayload,
} from '../../src/infrastructure/agentcore-viewer-preference-store.ts';

const preferencePayload = (preference: {recapDepth: string; languageComplexity: string}) => ({
  json: {
    content: {
      schemaVersion: 1,
      eventType: 'contextcue.recap-preference.v1',
      preference,
    },
  },
});

describe('AgentCore preference event parsing', () => {
  it('accepts only the explicitly versioned, bounded preference JSON', () => {
    assert.deepEqual(
      preferenceFromMemoryPayload(preferencePayload({recapDepth: 'detailed', languageComplexity: 'simple'})),
      {recapDepth: 'detailed', languageComplexity: 'simple'},
    );
    assert.equal(preferenceFromMemoryPayload({json: {content: {text: 'a future scene'}}}), undefined);
  });

  it('selects the newest valid preference and ignores untyped event content', () => {
    const preference = newestViewerPreference([
      {eventTimestamp: new Date('2026-01-01'), payload: [preferencePayload({recapDepth: 'quick', languageComplexity: 'standard'})]},
      {eventTimestamp: new Date('2026-01-03'), payload: [{json: {content: {story: 'do not parse'}}}]},
      {eventTimestamp: new Date('2026-01-02'), payload: [preferencePayload({recapDepth: 'detailed', languageComplexity: 'simple'})]},
    ]);
    assert.deepEqual(preference, {recapDepth: 'detailed', languageComplexity: 'simple'});
  });
});
