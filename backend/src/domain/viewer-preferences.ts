import type {
  RecapFeedback,
  ViewerRecapPreference,
} from './context.types.ts';

export const DEFAULT_RECAP_PREFERENCE: ViewerRecapPreference = {
  recapDepth: 'standard',
  languageComplexity: 'standard',
};

/** Merges a deliberately small, remote-friendly feedback control into a safe profile. */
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

export const recapWordLimit = (preference: ViewerRecapPreference | undefined) => {
  switch (preference?.recapDepth ?? DEFAULT_RECAP_PREFERENCE.recapDepth) {
    case 'quick':
      return 14;
    case 'detailed':
      return 30;
    case 'standard':
      return 22;
  }
};

/**
 * Fixed instructions rather than user-provided prose keep response tailoring
 * separate from the model's factual/spoiler boundary.
 */
export const recapStyleInstruction = (preference: ViewerRecapPreference | undefined) => {
  const resolved = preference ?? DEFAULT_RECAP_PREFERENCE;
  const depth = {
    quick: 'Use exactly one concise sentence, up to 14 words.',
    standard: 'Use one or two concise sentences, up to 22 words.',
    detailed: 'Use up to two concise sentences, up to 30 words. Include one causal link when the reviewed timeline supports it.',
  }[resolved.recapDepth];
  const language =
    resolved.languageComplexity === 'simple'
      ? 'Use plain everyday words and short clauses.'
      : 'Use clear, natural TV-readable language.';
  return `${depth} ${language}`;
};
