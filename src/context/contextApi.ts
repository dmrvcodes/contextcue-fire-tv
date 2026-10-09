import {
  ContextAction,
  ContextResponse,
  createContextResponse,
  cuesAtBoundary,
  passesSpoilerGuard,
} from './contextEngine';
import {CONTEXT_API_URL} from '../config/environment';
import {demoMedia} from '../media/demoMedia';
import {
  applyRecapFeedback,
  isViewerRecapPreference,
  type PreferenceSource,
  type RecapFeedback,
  type ViewerSession,
  type ViewerRecapPreference,
} from './viewerPreferences';

interface ApiResponse {
  answer?: string;
  confidence?: string;
  spoilerSafe?: boolean;
  sourceCueCount?: number;
  model?: string;
  recapPreference?: unknown;
  preferenceSource?: unknown;
  preferencePersisted?: unknown;
}

const isPreferenceSource = (value: unknown): value is PreferenceSource =>
  value === 'default' || value === 'memory' || value === 'feedback';

export const requestContextCue = async (
  action: ContextAction,
  boundary: number,
  viewer?: ViewerSession,
  recapFeedback?: RecapFeedback,
  fallbackPreference?: ViewerRecapPreference,
): Promise<ContextResponse> => {
  const localPreference =
    action !== 'recap'
      ? undefined
      : recapFeedback
        ? applyRecapFeedback(fallbackPreference, recapFeedback)
        : fallbackPreference;
  const local = createContextResponse(action, boundary, localPreference);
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
        // The backend resolves every programme fact from a private, versioned
        // S3 manifest. A compromised client cannot inject or reveal timeline data.
        assetId: demoMedia.id,
        boundary,
        ...(viewer ? {viewer} : {}),
        ...(recapFeedback ? {recapFeedback} : {}),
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
    const recapPreference = isViewerRecapPreference(data.recapPreference)
      ? data.recapPreference
      : local.recapPreference;
    const preferenceSource = isPreferenceSource(data.preferenceSource)
      ? data.preferenceSource
      : recapFeedback
        ? 'feedback'
        : undefined;
    const preferencePersisted = typeof data.preferencePersisted === 'boolean'
      ? data.preferencePersisted
      : undefined;
    const evidence = [
      data.confidence === 'fallback'
        ? `Temporal Agent answer replaced by the Spoiler Guard · ${data.sourceCueCount ?? visible.length} scenes sent`
        : `ContextCue Temporal Agent · Amazon Bedrock / ${data.model || 'Nova'} · ${data.sourceCueCount ?? visible.length} scenes sent · ${data.confidence || 'verified'} confidence`,
      recapPreference && preferenceSource
        ? `AgentCore Memory · ${preferencePersisted === false ? 'preference applied for this recap' : 'viewer style applied'}`
        : undefined,
    ]
      .filter((part): part is string => part !== undefined)
      .join(' · ');
    return {
      ...local,
      answer: data.answer,
      evidence,
      ...(recapPreference ? {recapPreference} : {}),
      ...(preferenceSource ? {preferenceSource} : {}),
      ...(preferencePersisted === undefined ? {} : {preferencePersisted}),
    };
  } catch {
    return local;
  } finally {
    clearTimeout(timeout);
  }
};
