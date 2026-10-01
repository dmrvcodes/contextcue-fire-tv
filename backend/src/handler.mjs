import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import {enforceSpoilerBoundary} from './guard.mjs';
import {buildPrompt, parseModelJson} from './prompt.mjs';

const client = new BedrockRuntimeClient({});
const MODEL_ID = process.env.MODEL_ID || 'amazon.nova-lite-v1:0';
const ALLOWED_ACTIONS = new Set(['recap', 'who', 'simplify']);

const response = (statusCode, body) => ({
  statusCode,
  headers: {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
  },
  body: JSON.stringify(body),
});

export const validateRequest = input => {
  if (!input || !ALLOWED_ACTIONS.has(input.action)) throw new Error('Invalid action');
  if (!Number.isFinite(input.boundary) || input.boundary < 0) throw new Error('Invalid boundary');
  if (!Array.isArray(input.cues) || input.cues.length > 40) throw new Error('Invalid cues');
  const cues = input.cues
    .filter(cue => Number(cue.start) <= input.boundary)
    .slice(-12)
    .map(cue => ({
      start: Number(cue.start),
      end: Number(cue.end),
      text: String(cue.text).slice(0, 500),
      ...(cue.recap ? {recap: String(cue.recap).slice(0, 300)} : {}),
      ...(cue.simple ? {simple: String(cue.simple).slice(0, 300)} : {}),
      entities: Array.isArray(cue.entities)
        ? cue.entities.slice(0, 12).map(String)
        : [],
    }));
  // Character notes are only kept for names that already appear in the cues.
  const introduced = new Set(cues.flatMap(cue => cue.entities));
  const characters = Object.fromEntries(
    Object.entries(input.characters && typeof input.characters === 'object' ? input.characters : {})
      .filter(([name]) => introduced.has(name))
      .map(([name, description]) => [name, String(description).slice(0, 200)]),
  );
  return {
    action: input.action,
    boundary: input.boundary,
    cues,
    characters,
    futureOnlyEntities: Array.isArray(input.futureOnlyEntities)
      ? input.futureOnlyEntities.slice(0, 50).map(String)
      : [],
  };
};

export const handler = async event => {
  try {
    const request = validateRequest(JSON.parse(event.body || '{}'));
    const result = await client.send(
      new ConverseCommand({
        modelId: MODEL_ID,
        messages: [{role: 'user', content: [{text: buildPrompt(request)}]}],
        inferenceConfig: {maxTokens: 160, temperature: 0.1, topP: 0.8},
      }),
    );
    const text = result.output?.message?.content?.[0]?.text || '';
    let candidate = {};
    try {
      candidate = parseModelJson(text);
    } catch {
      // Unparseable model output falls through to the guard's safe answer.
      console.warn('Model returned non-JSON output');
    }
    const guarded = enforceSpoilerBoundary(candidate, request);
    return response(200, {
      ...guarded,
      boundary: request.boundary,
      sourceCueCount: request.cues.length,
      model: MODEL_ID,
    });
  } catch (error) {
    return response(400, {error: error instanceof Error ? error.message : 'Unknown error'});
  }
};
