import type {
  CandidateAnswer,
  ContextAction,
  ContextCue,
  ContextRequest,
  GuardRejection,
} from './context.types.ts';
import {recapWordLimit, recapWordRange} from './viewer-preferences.ts';

// Longer answers do not fit the TV card; the reviewed fallback always does.
export const MAX_WORDS: Record<ContextAction, number> = {recap: 30, who: 28};

export const maxWordsFor = (request: ContextRequest) =>
  request.action === 'recap' ? recapWordLimit(request.recapPreference) : MAX_WORDS.who;

/**
 * A very early playback boundary does not contain enough reviewed facts to
 * require an artificial minimum. Once material exists, the style range is a
 * product contract rather than a best-effort model suggestion.
 */
export const minimumWordsFor = (request: ContextRequest) => {
  if (request.action !== 'recap') return 1;
  const {recapDepth} = request.recapPreference ?? {recapDepth: 'standard'};
  const requiredCueCount = recapDepth === 'detailed' ? 3 : recapDepth === 'standard' ? 2 : 1;
  return request.cues.length >= requiredCueCount ? recapWordRange(request.recapPreference).min : 1;
};

/** The current cue plus two earlier reviewed cues make a detailed recap meaningfully additive. */
export const requiredDetailedCueIds = (request: ContextRequest) =>
  request.action === 'recap' && request.recapPreference?.recapDepth === 'detailed'
    ? request.cues
        .slice(-3)
        .flatMap(cue => (cue.id ? [cue.id] : []))
    : [];

/**
 * Models occasionally overrun an instruction by a few words. Ask for a smaller
 * budget than the hard, viewer-facing TV-card maximum so the independent guard
 * remains a safeguard rather than the normal response path.
 */
export const modelWordTargetFor = (request: ContextRequest) =>
  request.action === 'recap' && request.recapPreference?.recapDepth === 'detailed'
    ? maxWordsFor(request)
    : Math.max(8, maxWordsFor(request) - 4);

const normalize = (value: string) => value.toLocaleLowerCase();

const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;

const sentenceCount = (value: string) => value.match(/[^.!?]+(?:[.!?]+|$)/g)?.length ?? 0;

const mentions = (answer: string, name: string) => normalize(answer).includes(normalize(name));

export const containsFutureEntity = (answer: string, futureOnlyEntities: string[]) =>
  futureOnlyEntities.some(entity => mentions(answer, entity));

// Models sometimes echo the button label ("Who's that?"), a tool field label
// ("Current moment:") or copy template brackets.
export const stripEchoedQuestion = (answer: string) =>
  answer
    .replace(/^["'“]?(who'?s that|who is this|catch me up)\??["'”]?[\s:.-]*/i, '')
    .replace(/^current\s*moment\s*:\s*/i, '')
    .replace(/[<>]/g, '')
    .trim();

const describe = (name: string, characters: Record<string, string>) =>
  characters[name] ? `${name} is ${characters[name]}.` : `${name} is on screen.`;

const detailedFallback = (cues: ContextRequest['cues']) => {
  const recent = cues.slice(-3);
  const newestFirst = [recent.at(-1), ...recent.slice(0, -1).reverse()].filter(
    (cue): cue is NonNullable<typeof cue> => cue !== undefined,
  );
  const selected: string[] = [];
  let remaining = MAX_WORDS.recap;
  for (const cue of newestFirst) {
    const sentence = (cue.recap ?? cue.text).trim();
    const words = wordCount(sentence);
    if (words <= remaining) {
      selected.push(sentence);
      remaining -= words;
    }
  }
  return selected.join(' ') || newestFirst[0]?.recap || newestFirst[0]?.text || '';
};

/** The reviewed answer for this moment; always safe, used whenever the model's is not. */
export const safeFallback = (request: ContextRequest): string => {
  const {action, cues, characters} = request;
  const latest = cues.at(-1);
  if (!latest) {
    return 'The story is just beginning. Keep watching to learn more.';
  }
  if (action === 'recap') {
    if (request.recapPreference?.recapDepth === 'detailed') {
      return detailedFallback(cues);
    }
    return latest.recap ?? cues.slice(-3).map(cue => cue.text).join(' ');
  }
  return latest.entities.length
    ? latest.entities.map(name => describe(name, characters)).join(' ')
    : 'No characters have appeared on screen yet.';
};

// A "who" answer must name someone on screen in the latest cue and nobody else.
const namesOffScreenCharacter = (answer: string, request: ContextRequest) => {
  if (request.action !== 'who') {
    return false;
  }
  const onScreen = request.cues.at(-1)?.entities ?? [];
  const known = new Set([
    ...Object.keys(request.characters),
    ...request.cues.flatMap(cue => cue.entities),
  ]);
  return (
    !onScreen.some(name => mentions(answer, name)) ||
    [...known].some(name => !onScreen.includes(name) && mentions(answer, name))
  );
};

// A multi-person frame should not silently collapse to the first name the model
// happened to produce. The reviewed fallback has all current descriptions.
const omitsOnScreenCharacter = (answer: string, request: ContextRequest) =>
  request.action === 'who' &&
  (request.cues.at(-1)?.entities ?? []).some(name => !mentions(answer, name));

// Identity alone is not a useful "Who's that?" response. Requiring the
// approved catalog description also prevents the agent from replacing grounded
// information with an unsupported model guess about a visible character.
const omitsOnScreenDescription = (answer: string, request: ContextRequest) =>
  request.action === 'who' &&
  (request.cues.at(-1)?.entities ?? []).some(name => {
    const description = request.characters[name];
    return Boolean(description) && !mentions(answer, description);
  });

const hasRequiredDetailedCoverage = (candidate: CandidateAnswer | undefined, request: ContextRequest) => {
  const required = requiredDetailedCueIds(request);
  if (required.length === 0) return true;
  const grounded = candidate?.groundedCueIds ?? [];
  const known = new Set(request.cues.flatMap(cue => (cue.id ? [cue.id] : [])));
  return new Set(grounded).size === grounded.length && grounded.every(id => known.has(id)) && required.every(id => grounded.includes(id));
};

const rejectionFor = (
  candidate: CandidateAnswer | undefined,
  answer: string,
  request: ContextRequest,
): GuardRejection | undefined => {
  if (!answer) {
    return 'no_answer';
  }
  if (wordCount(answer) > maxWordsFor(request)) {
    return 'too_long';
  }
  if (wordCount(answer) < minimumWordsFor(request)) {
    return 'too_short';
  }
  if (request.action === 'recap' && request.recapPreference?.recapDepth === 'detailed') {
    const sentences = sentenceCount(answer);
    if (sentences < 2 || sentences > 3) {
      return 'invalid_detailed_format';
    }
    if (!hasRequiredDetailedCoverage(candidate, request)) {
      return 'insufficient_timeline_coverage';
    }
  }
  if (containsFutureEntity(answer, request.futureOnlyEntities)) {
    return 'future_entity';
  }
  if (namesOffScreenCharacter(answer, request)) {
    return 'off_screen_character';
  }
  if (omitsOnScreenCharacter(answer, request)) {
    return 'incomplete_character_set';
  }
  if (omitsOnScreenDescription(answer, request)) {
    return 'incomplete_character_description';
  }
  return undefined;
};

/**
 * A recap that overruns the TV card keeps its longest leading run of whole
 * sentences that fits. The result is a subset of the model's own text, and
 * every guard check below still runs on it, so trimming can never add a fact.
 */
export const fitRecapToCard = (answer: string, request: ContextRequest) => {
  const limit = maxWordsFor(request);
  if (request.action !== 'recap' || wordCount(answer) <= limit) {
    return answer;
  }
  let kept = '';
  for (const sentence of answer.match(/[^.!?]+[.!?]+/g) ?? []) {
    const next = `${kept} ${sentence.trim()}`.trim();
    if (wordCount(next) > limit) break;
    kept = next;
  }
  return kept || answer;
};

/**
 * Once the guard has proven that a "Who's that?" answer names exactly the
 * on-screen characters with their approved descriptions, render that same set
 * in one fixed TV format so model punctuation drift (missing colons, trailing
 * semicolons) never reaches the screen.
 */
const presentCharacterList = (request: ContextRequest) =>
  (request.cues.at(-1)?.entities ?? []).map(name => describe(name, request.characters)).join(' ');

/** Deterministic last line of defence: the model's answer is shown only if it passes. */
export const enforceSpoilerBoundary = (
  candidate: CandidateAnswer | undefined,
  request: ContextRequest,
): ContextCue => {
  const answer = fitRecapToCard(stripEchoedQuestion(candidate?.answer ?? ''), request);
  const rejectedBecause = rejectionFor(candidate, answer, request);
  if (rejectedBecause) {
    return {
      answer: safeFallback(request),
      confidence: 'fallback',
      spoilerSafe: true,
      rejectedBecause,
    };
  }
  return {
    answer: request.action === 'who' ? presentCharacterList(request) : answer,
    confidence: candidate?.confidence ?? 'medium',
    spoilerSafe: true,
  };
};
