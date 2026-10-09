import type {
  CandidateAnswer,
  ContextAction,
  ContextCue,
  ContextRequest,
  GuardRejection,
} from './context.types.ts';
import {recapWordLimit} from './viewer-preferences.ts';

// Longer answers do not fit the TV card; the reviewed fallback always does.
export const MAX_WORDS: Record<ContextAction, number> = {recap: 30, who: 28};

export const maxWordsFor = (request: ContextRequest) =>
  request.action === 'recap' ? recapWordLimit(request.recapPreference) : MAX_WORDS.who;

/**
 * Models occasionally overrun an instruction by a few words. Ask for a smaller
 * budget than the hard, viewer-facing TV-card maximum so the independent guard
 * remains a safeguard rather than the normal response path.
 */
export const modelWordTargetFor = (request: ContextRequest) => Math.max(8, maxWordsFor(request) - 4);

const normalize = (value: string) => value.toLocaleLowerCase();

const mentions = (answer: string, name: string) => normalize(answer).includes(normalize(name));

export const containsFutureEntity = (answer: string, futureOnlyEntities: string[]) =>
  futureOnlyEntities.some(entity => mentions(answer, entity));

// Models sometimes echo the button label ("Who's that?") or copy template brackets.
export const stripEchoedQuestion = (answer: string) =>
  answer
    .replace(/^["'“]?(who'?s that|who is this|catch me up)\??["'”]?[\s:.-]*/i, '')
    .replace(/[<>]/g, '')
    .trim();

const describe = (name: string, characters: Record<string, string>) =>
  characters[name] ? `${name} is ${characters[name]}.` : `${name} is on screen.`;

/** The reviewed answer for this moment; always safe, used whenever the model's is not. */
export const safeFallback = ({action, cues, characters}: ContextRequest): string => {
  const latest = cues.at(-1);
  if (!latest) {
    return 'The story is just beginning. Keep watching to learn more.';
  }
  if (action === 'recap') {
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

const rejectionFor = (answer: string, request: ContextRequest): GuardRejection | undefined => {
  if (!answer) {
    return 'no_answer';
  }
  if (answer.split(/\s+/).length > maxWordsFor(request)) {
    return 'too_long';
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

/** Deterministic last line of defence: the model's answer is shown only if it passes. */
export const enforceSpoilerBoundary = (
  candidate: CandidateAnswer | undefined,
  request: ContextRequest,
): ContextCue => {
  const answer = stripEchoedQuestion(candidate?.answer ?? '');
  const rejectedBecause = rejectionFor(answer, request);
  if (rejectedBecause) {
    return {
      answer: safeFallback(request),
      confidence: 'fallback',
      spoilerSafe: true,
      rejectedBecause,
    };
  }
  return {answer, confidence: candidate?.confidence ?? 'medium', spoilerSafe: true};
};
