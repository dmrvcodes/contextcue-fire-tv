export const RECAP_FEEDBACKS = ['more_context', 'shorter', 'simpler'] as const;
export type RecapFeedback = (typeof RECAP_FEEDBACKS)[number];

export interface ViewerSession {
  actorId: string;
  sessionId: string;
}

export interface ViewerRecapPreference {
  recapDepth: 'quick' | 'standard' | 'detailed';
  languageComplexity: 'simple' | 'standard';
}

export type PreferenceSource = 'default' | 'memory' | 'feedback';

export const DEFAULT_RECAP_PREFERENCE: ViewerRecapPreference = {
  recapDepth: 'standard',
  languageComplexity: 'standard',
};

const opaqueSuffix = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

/**
 * An installation-independent, anonymous ID pair. It remains in memory for
 * this viewing session only; no login, name or programme content is sent.
 */
export const createViewerSession = (): ViewerSession => ({
  actorId: `viewer-${opaqueSuffix()}`,
  sessionId: `session-${opaqueSuffix()}`,
});

export const applyRecapFeedback = (
  current: ViewerRecapPreference | undefined,
  feedback: RecapFeedback,
): ViewerRecapPreference => {
  const preference = current ?? DEFAULT_RECAP_PREFERENCE;
  switch (feedback) {
    case 'more_context':
      return {...preference, recapDepth: 'detailed'};
    case 'shorter':
      return {...preference, recapDepth: 'quick'};
    case 'simpler':
      return {...preference, languageComplexity: 'simple'};
  }
};

export const feedbackLabel = (feedback: RecapFeedback) =>
  ({
    more_context: 'More context',
    shorter: 'Keep it shorter',
    simpler: 'Explain more simply',
  })[feedback];

export const preferenceLabel = (preference: ViewerRecapPreference) => {
  const labels = [
    preference.recapDepth === 'detailed'
      ? 'More context'
      : preference.recapDepth === 'quick'
        ? 'Shorter recap'
        : undefined,
    preference.languageComplexity === 'simple' ? 'Simpler wording' : undefined,
  ].filter((label): label is string => label !== undefined);
  return labels.length ? labels.join(' · ') : 'Standard recap';
};

export const isViewerRecapPreference = (value: unknown): value is ViewerRecapPreference => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const preference = value as Record<string, unknown>;
  return (
    (preference.recapDepth === 'quick' ||
      preference.recapDepth === 'standard' ||
      preference.recapDepth === 'detailed') &&
    (preference.languageComplexity === 'simple' || preference.languageComplexity === 'standard')
  );
};
