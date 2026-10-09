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

  it("sends Who's that? with only the asset id and playback boundary", async () => {
    const fetchMock = respond({answer: 'Bunny is a big, gentle rabbit.', spoilerSafe: true});
    global.fetch = fetchMock;
    const result = await requestContextCue('who', 50);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({action: 'who', assetId: 'contextcue-demo', boundary: 50});
    expect(result.evidence).toMatch(/^ContextCue Temporal Agent/);
  });

  it('never sends timeline, character, or future-entity data from the TV client', async () => {
    const fetchMock = respond({answer: 'Bunny is out.', spoilerSafe: true});
    global.fetch = fetchMock;
    await requestContextCue('recap', 20);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({action: 'recap', assetId: 'contextcue-demo', boundary: 20});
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

  it('preserves the selected recap density in an on-device fallback', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    const selected = {recapDepth: 'detailed' as const, languageComplexity: 'simple' as const};

    const result = await requestContextCue('recap', 72, createViewerSession(), undefined, selected);

    expect(result).toEqual(createContextResponse('recap', 72, selected));
    expect(result.recapPreference).toEqual(selected);
  });

  it('composes More context with the current local preference during an outage', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    const current = {recapDepth: 'standard' as const, languageComplexity: 'simple' as const};

    const result = await requestContextCue('recap', 72, createViewerSession(), 'more_context', current);

    expect(result.recapPreference).toEqual({recapDepth: 'detailed', languageComplexity: 'simple'});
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
