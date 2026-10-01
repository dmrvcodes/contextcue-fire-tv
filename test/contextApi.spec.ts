import {requestContextCue} from '../src/context/contextApi';
import {createContextResponse} from '../src/context/contextEngine';

const respond = (body: object, ok = true) =>
  jest.fn().mockResolvedValue({ok, json: async () => body});

describe('requestContextCue', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("answers Who's that? from the catalog without calling the API", async () => {
    global.fetch = jest.fn();
    const result = await requestContextCue('who', 50);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(result.answer).toBe(createContextResponse('who', 50).answer);
  });

  it('sends only cues and characters seen before the boundary', async () => {
    const fetchMock = respond({answer: 'Bunny is out.', spoilerSafe: true});
    global.fetch = fetchMock;
    await requestContextCue('recap', 20);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.cues.every((cue: {start: number}) => cue.start <= 20)).toBe(true);
    expect(Object.keys(body.characters)).toEqual(['Bunny']);
  });

  it('uses the Bedrock answer when it passes the guard', async () => {
    global.fetch = respond({answer: 'Bunny is out.', spoilerSafe: true, model: 'nova'});
    const result = await requestContextCue('recap', 20);
    expect(result.answer).toBe('Bunny is out.');
    expect(result.evidence).toMatch(/^Amazon Bedrock/);
  });

  it('falls back on-device when the API is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    const result = await requestContextCue('recap', 20);
    expect(result).toEqual(createContextResponse('recap', 20));
    expect(result.evidence).toMatch(/^On-device fallback/);
  });

  it('falls back on-device when the API returns an error', async () => {
    global.fetch = respond({message: 'Too Many Requests'}, false);
    expect((await requestContextCue('simplify', 20)).answer).toBe(
      createContextResponse('simplify', 20).answer,
    );
  });

  it('rejects a model answer that names a future-only character', async () => {
    global.fetch = respond({answer: 'Frank is hiding nearby.', spoilerSafe: true});
    const result = await requestContextCue('recap', 20);
    expect(result.answer).not.toContain('Frank');
    expect(result.evidence).toMatch(/^On-device fallback/);
  });
});
