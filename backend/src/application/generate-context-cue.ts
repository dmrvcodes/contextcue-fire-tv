import type {
  AppliedRecapPreference,
  ContextCue,
  ContextRequest,
} from '../domain/context.types.ts';
import {enforceSpoilerBoundary, safeFallback} from '../domain/spoiler-guard.ts';
import {applyRecapFeedback, DEFAULT_RECAP_PREFERENCE} from '../domain/viewer-preferences.ts';
import type {ContextGenerator, ViewerPreferenceStore} from './ports.ts';

export interface GeneratedContextCue extends ContextCue {
  boundary: number;
  sourceCueCount: number;
  /** Whether the model was asked at all. */
  modelInvoked: boolean;
  recapPreference?: AppliedRecapPreference;
}

export type GenerateContextCue = (request: ContextRequest) => Promise<GeneratedContextCue>;

export const createGenerateContextCue =
  ({
    generator,
    preferenceStore,
  }: {
    generator: ContextGenerator;
    preferenceStore?: ViewerPreferenceStore;
  }): GenerateContextCue =>
  async request => {
    let requestWithPreference = request;
    let appliedPreference: AppliedRecapPreference | undefined;
    if (request.action === 'recap' && request.viewer) {
      let remembered;
      try {
        remembered = await preferenceStore?.read(request.viewer);
      } catch {
        // Personalization is an optional enhancement, never a dependency of a safe recap.
        remembered = undefined;
      }
      const preference = request.recapFeedback
        ? applyRecapFeedback(remembered, request.recapFeedback)
        : remembered ?? DEFAULT_RECAP_PREFERENCE;
      let persisted: boolean | undefined;
      if (request.recapFeedback) {
        try {
          persisted = (await preferenceStore?.write(request.viewer, preference)) ?? false;
        } catch {
          persisted = false;
        }
      }
      appliedPreference = {
        preference,
        source: request.recapFeedback ? 'feedback' : remembered ? 'memory' : 'default',
        ...(persisted === undefined ? {} : {persisted}),
      };
      requestWithPreference = {...request, recapPreference: preference};
    }

    const provenance = {
      boundary: requestWithPreference.boundary,
      sourceCueCount: requestWithPreference.cues.length,
      ...(appliedPreference ? {recapPreference: appliedPreference} : {}),
    };
    // Nothing has been watched yet: there is nothing to summarize, so skip the model.
    if (requestWithPreference.cues.length === 0) {
      return {
        answer: safeFallback(requestWithPreference),
        confidence: 'fallback',
        spoilerSafe: true,
        ...provenance,
        modelInvoked: false,
      };
    }
    const candidate = await generator.generate(requestWithPreference);
    return {
      ...enforceSpoilerBoundary(candidate, requestWithPreference),
      ...provenance,
      modelInvoked: true,
    };
  };
