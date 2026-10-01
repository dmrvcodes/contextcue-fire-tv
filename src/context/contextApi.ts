import {
  ContextAction,
  ContextResponse,
  createContextResponse,
  cuesAtBoundary,
  futureOnlyEntities,
  passesSpoilerGuard,
} from './contextEngine';
import {characters} from '../media/demoMedia';

export const CONTEXT_API_URL =
  'https://ze0gsqytsc.execute-api.us-east-1.amazonaws.com/v1/context';

interface ApiResponse {
  answer?: string;
  confidence?: string;
  spoilerSafe?: boolean;
  sourceCueCount?: number;
  model?: string;
}

export const requestContextCue = async (
  action: ContextAction,
  boundary: number,
): Promise<ContextResponse> => {
  const local = createContextResponse(action, boundary);
  // "Who's that?" is a factual lookup: the character catalog filtered to the
  // boundary is always correct, so it never needs a model.
  if (action === 'who') {
    return {
      ...local,
      evidence: 'Character catalog · only characters seen so far',
    };
  }
  const visible = cuesAtBoundary(boundary);
  const introduced = new Set(visible.flatMap(({cue}) => cue.entities));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(CONTEXT_API_URL, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      signal: controller.signal,
      body: JSON.stringify({
        action,
        boundary,
        cues: visible.map(({cue}) => cue),
        characters: Object.fromEntries(
          Object.entries(characters).filter(([name]) => introduced.has(name)),
        ),
        futureOnlyEntities: futureOnlyEntities(boundary),
      }),
    });
    if (!response.ok) {
      return local;
    }
    const data = (await response.json()) as ApiResponse;
    if (
      !data.answer ||
      data.spoilerSafe !== true ||
      !passesSpoilerGuard(data.answer, boundary)
    ) {
      return local;
    }
    return {
      ...local,
      answer: data.answer,
      evidence:
        data.confidence === 'fallback'
          ? `Amazon Bedrock answer replaced by the Spoiler Guard · ${data.sourceCueCount ?? visible.length} scenes sent`
          : `Amazon Bedrock · ${data.model || 'Nova'} · ${data.sourceCueCount ?? visible.length} scenes sent · ${data.confidence || 'verified'} confidence`,
    };
  } catch {
    return local;
  } finally {
    clearTimeout(timeout);
  }
};
