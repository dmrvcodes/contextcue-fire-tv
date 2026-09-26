import {
  createContextResponse,
  cuesAtBoundary,
  futureOnlyEntities,
  passesSpoilerGuard,
} from '../src/context/contextEngine';

describe('ContextCue timeline boundary', () => {
  it('never includes cues from after the playback position', () => {
    expect(cuesAtBoundary(54).map(({index}) => index)).toEqual([0, 1]);
  });

  it('identifies characters that are only introduced later', () => {
    expect(futureOnlyEntities(54)).toEqual(['Frank', 'Rinky', 'Gamera']);
  });

  it('rejects an answer that leaks a future-only character', () => {
    expect(passesSpoilerGuard('Frank is secretly nearby.', 54)).toBe(false);
  });

  it('builds a sourced recap constrained to the boundary', () => {
    const result = createContextResponse('recap', 54);
    expect(result.sourceCueIndexes).toEqual([0, 1]);
    expect(result.answer).not.toContain('Frank');
    expect(result.boundary).toBe(54);
  });
});
