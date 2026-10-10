import type {
  RecapFeedback,
  ViewerRecapPreference,
} from './context.types.ts';

export const DEFAULT_RECAP_PREFERENCE: ViewerRecapPreference = {
  recapDepth: 'standard',
  languageComplexity: 'standard',
};

export interface RecapWordRange {
  min: number;
  max: number;
}

const RECAP_WORD_RANGES: Record<ViewerRecapPreference['recapDepth'], RecapWordRange> = {
  quick: {min: 1, max: 12},
  standard: {min: 12, max: 20},
  detailed: {min: 22, max: 30},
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

export const recapWordRange = (preference: ViewerRecapPreference | undefined) =>
  RECAP_WORD_RANGES[preference?.recapDepth ?? DEFAULT_RECAP_PREFERENCE.recapDepth];

export const recapWordLimit = (preference: ViewerRecapPreference | undefined) => recapWordRange(preference).max;

/**
 * Fixed instructions rather than user-provided prose keep response tailoring
 * separate from the model's factual/spoiler boundary.
 */
export const recapStyleInstruction = (preference: ViewerRecapPreference | undefined) => {
  const resolved = preference ?? DEFAULT_RECAP_PREFERENCE;
  const depth = {
    quick: 'Use exactly one concise sentence, at most 12 words.',
    standard: 'Use one or two concise sentences, between 12 and 20 words.',
    detailed:
      'Use exactly two sentences, between 22 and 30 words in total. Sentence one, about 12 words: what is happening now. Sentence two, about 14 words: connect it to at least two distinct earlier watched moments that explain it.',
  }[resolved.recapDepth];
  const language =
    resolved.languageComplexity === 'simple'
      ? 'Use plain everyday words and short clauses.'
      : 'Use clear, natural TV-readable language.';
  return `${depth} ${language}`;
};
