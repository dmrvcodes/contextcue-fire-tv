import {
  createContextResponse,
  cuesAtBoundary,
  futureOnlyEntities,
  passesSpoilerGuard,
} from '../src/context/contextEngine';

// The three animals first appear at 46.5s.
const rodents = ['Frank', 'Rinky', 'Gimera'];

describe('ContextCue timeline boundary', () => {
  it('never includes cues from after the playback position', () => {
    expect(cuesAtBoundary(46.4).map(({index}) => index)).toEqual([0, 1, 2, 3]);
    expect(cuesAtBoundary(46.5).map(({index}) => index)).toEqual([0, 1, 2, 3, 4]);
  });

  it('identifies characters that are only introduced later', () => {
    expect(futureOnlyEntities(4)).toEqual(['Bunny', ...rodents]);
    expect(futureOnlyEntities(46.4)).toEqual(rodents);
    expect(futureOnlyEntities(46.5)).toEqual([]);
  });

  it('rejects an answer that leaks a future-only character', () => {
    expect(passesSpoilerGuard('Frank is secretly nearby.', 46)).toBe(false);
    expect(passesSpoilerGuard('Bunny enjoys the morning.', 46)).toBe(true);
  });

  it('builds a sourced recap constrained to the boundary', () => {
    const result = createContextResponse('recap', 46);
    expect(result.sourceCueIndexes).toEqual([1, 2, 3]);
    expect(result.answer).not.toMatch(/animals|squirrel|Frank/);
    expect(result.boundary).toBe(46);
  });

  it('catches up with the reviewed two-line summary', () => {
    expect(createContextResponse('recap', 72).answer).toBe(
      'The three animals are throwing fruit at Bunny. They are doing it on purpose.',
    );
    expect(createContextResponse('recap', 72)).toMatchObject({scenesUsed: 9, scenesTotal: 10});
  });

  it('recaps at most the last three cues', () => {
    expect(createContextResponse('recap', 78).sourceCueIndexes).toEqual([7, 8, 9]);
  });

  it('changes only recap density for an explicit viewer style, never its boundary', () => {
    const quick = createContextResponse('recap', 72, {recapDepth: 'quick', languageComplexity: 'standard'});
    const detailed = createContextResponse('recap', 72, {recapDepth: 'detailed', languageComplexity: 'simple'});
    expect(quick.answer.split(/\s+/).length).toBeLessThanOrEqual(14);
    expect(detailed.answer.split(/\s+/).length).toBeGreaterThanOrEqual(quick.answer.split(/\s+/).length);
    expect(detailed.answer).toMatch(/throwing fruit/i);
    expect(detailed.answer).toMatch(/apple/i);
    expect(detailed.answer).toMatch(/[.!?]$/);
    expect(passesSpoilerGuard(quick.answer, 72)).toBe(true);
    expect(passesSpoilerGuard(detailed.answer, 72)).toBe(true);
  });
});

describe('ContextCue actions', () => {
  it('names only Bunny before the other animals appear', () => {
    const {answer} = createContextResponse('who', 20);
    expect(answer).toMatch(/^Bunny is/);
    rodents.forEach(name => expect(answer).not.toContain(name));
  });

  it('says nobody is on screen before Bunny appears', () => {
    expect(createContextResponse('who', 3).answer).toBe(
      'No characters have appeared on screen yet.',
    );
  });

  it('names the characters on screen once they are introduced', () => {
    const {answer} = createContextResponse('who', 50);
    rodents.forEach(name => expect(answer).toContain(name));
  });

  it('never returns a spoiler-guard refusal for legal answers', () => {
    for (let t = 0; t <= 79; t += 0.5) {
      (['recap', 'who'] as const).forEach(action => {
        expect(createContextResponse(action, t).answer).not.toMatch(/cannot answer/);
      });
    }
  });
});
