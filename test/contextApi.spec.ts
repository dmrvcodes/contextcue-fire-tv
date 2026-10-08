import {requestContextCue} from '../src/context/contextApi';
import {createContextResponse} from '../src/context/contextEngine';
import {createViewerSession} from '../src/context/viewerPreferences';

const respond = (body: object, ok = true) =>
  jest.fn().mockResolvedValue({ok, json: async () => body});

describe('requestContextCue', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("sends Who's that? to the temporal agent with only already-visible characters", async () => {
    const fetchMock = respond({answer: 'Bunny is a big, gentle rabbit.', spoilerSafe: true});
    global.fetch = fetchMock;
    const result = await requestContextCue('who', 50);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.action).toBe('who');
    expect(Object.keys(body.characters)).toEqual(['Bunny', 'Frank', 'Rinky', 'Gimera']);
    expect(body.futureOnlyEntities).toEqual([]);
    expect(result.evidence).toMatch(/^ContextCue Temporal Agent/);
  });

  it('sends only cues and characters seen before the boundary', async () => {
    const fetchMock = respond({answer: 'Bunny is out.', spoilerSafe: true});
    global.fetch = fetchMock;
    await requestContextCue('recap', 20);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.cues.every((cue: {start: number}) => cue.start <= 20)).toBe(true);
    expect(Object.keys(body.characters)).toEqual(['Bunny']);
  });

  it('uses the Temporal Agent answer when it passes the guard', async () => {
    global.fetch = respond({answer: 'Bunny is out.', spoilerSafe: true, model: 'nova'});
    const result = await requestContextCue('recap', 20);
    expect(result.answer).toBe('Bunny is out.');
    expect(result.evidence).toMatch(/^ContextCue Temporal Agent/);
  });

  it('falls back on-device when the API is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    const result = await requestContextCue('recap', 20);
    expect(result).toEqual(createContextResponse('recap', 20));
    expect(result.evidence).toMatch(/^On-device fallback/);
  });

  it('falls back on-device when the API returns an error', async () => {
    global.fetch = respond({message: 'Too Many Requests'}, false);
    expect((await requestContextCue('recap', 20)).answer).toBe(
      createContextResponse('recap', 20).answer,
    );
  });

  it('rejects a model answer that names a future-only character', async () => {
    global.fetch = respond({answer: 'Frank is hiding nearby.', spoilerSafe: true});
    const result = await requestContextCue('recap', 20);
    expect(result.answer).not.toContain('Frank');
    expect(result.evidence).toMatch(/^On-device fallback/);
  });

  it('sends explicit recap feedback with an anonymous viewing session and returns the saved style', async () => {
    const viewer = createViewerSession();
    const fetchMock = respond({
      answer: 'Bunny woke up and is resting under a tree.',
      spoilerSafe: true,
      recapPreference: {recapDepth: 'detailed', languageComplexity: 'standard'},
      preferenceSource: 'feedback',
      preferencePersisted: true,
    });
    global.fetch = fetchMock;

    const result = await requestContextCue('recap', 20, viewer, 'more_context');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.viewer).toEqual(viewer);
    expect(body.recapFeedback).toBe('more_context');
    expect(result.recapPreference).toEqual({recapDepth: 'detailed', languageComplexity: 'standard'});
    expect(result.preferencePersisted).toBe(true);
    expect(result.evidence).toContain('AgentCore Memory');
  });
});
