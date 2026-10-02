import type {ContextCue, ContextRequest} from '../domain/context.types.ts';
import {enforceSpoilerBoundary, safeFallback} from '../domain/spoiler-guard.ts';
import type {ContextGenerator} from './ports.ts';

export interface GeneratedContextCue extends ContextCue {
  boundary: number;
  sourceCueCount: number;
  /** Whether the model was asked at all. */
  modelInvoked: boolean;
}

export type GenerateContextCue = (request: ContextRequest) => Promise<GeneratedContextCue>;

export const createGenerateContextCue =
  ({generator}: {generator: ContextGenerator}): GenerateContextCue =>
  async request => {
    const provenance = {boundary: request.boundary, sourceCueCount: request.cues.length};
    // Nothing has been watched yet: there is nothing to summarize, so skip the model.
    if (request.cues.length === 0) {
      return {
        answer: safeFallback(request),
        confidence: 'fallback',
        spoilerSafe: true,
        ...provenance,
        modelInvoked: false,
      };
    }
    const candidate = await generator.generate(request);
    return {...enforceSpoilerBoundary(candidate, request), ...provenance, modelInvoked: true};
  };
