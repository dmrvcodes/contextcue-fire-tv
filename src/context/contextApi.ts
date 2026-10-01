import {
  ContextAction,
  ContextResponse,
  createContextResponse,
  cuesAtBoundary,
  futureOnlyEntities,
  passesSpoilerGuard,
} from './contextEngine';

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
  const visible = cuesAtBoundary(boundary);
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
      evidence: `Amazon Bedrock · ${data.model || 'Nova'} · ${data.sourceCueCount ?? visible.length} boundary-safe cues · ${data.confidence || 'verified'} confidence.`,
    };
  } catch {
    return local;
  } finally {
    clearTimeout(timeout);
  }
};
