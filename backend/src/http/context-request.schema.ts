import {RequestValidationError, type ValidationIssue} from '../domain/context.errors.ts';
import {
  CONTEXT_ACTIONS,
  RECAP_FEEDBACKS,
  type ContextAction,
  type ContextRequest,
  type RecapFeedback,
  type TimelineCue,
  type ViewerSession,
} from '../domain/context.types.ts';

export const LIMITS = {
  // Live streams can run for days; anything beyond a week is a client bug.
  maxBoundarySeconds: 7 * 24 * 3600,
  maxCues: 40,
  // Only the most recent cues reach the model, which keeps the prompt small.
  cuesSentToModel: 12,
  maxEntitiesPerCue: 12,
  maxFutureOnlyEntities: 50,
  maxTextLength: 500,
  maxRecapLength: 300,
  maxCharacterNoteLength: 200,
} as const;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

// Matches AgentCore's documented constraints while keeping IDs opaque to the API.
const isActorId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9\-_/]{0,254}$/.test(value);

const isSessionId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value);

const parseViewer = (
  value: unknown,
  issues: ValidationIssue[],
): ViewerSession | undefined => {
  if (!isObject(value)) {
    issues.push({path: 'viewer', message: 'must be an object with opaque actorId and sessionId'});
    return undefined;
  }
  if (!isActorId(value.actorId)) {
    issues.push({path: 'viewer.actorId', message: 'must be an opaque AgentCore-compatible id'});
  }
  if (!isSessionId(value.sessionId)) {
    issues.push({path: 'viewer.sessionId', message: 'must be an opaque AgentCore-compatible id'});
  }
  return isActorId(value.actorId) && isSessionId(value.sessionId)
    ? {actorId: value.actorId, sessionId: value.sessionId}
    : undefined;
};

const parseCue = (value: unknown, path: string, issues: ValidationIssue[]): TimelineCue | undefined => {
  if (!isObject(value)) {
    issues.push({path, message: 'must be an object'});
    return undefined;
  }
  const {start, end, text, recap, entities = []} = value;
  const before = issues.length;
  if (!isFiniteNumber(start) || start < 0) {
    issues.push({path: `${path}.start`, message: 'must be a non-negative number'});
  }
  if (!isFiniteNumber(end) || (isFiniteNumber(start) && end < start)) {
    issues.push({path: `${path}.end`, message: 'must be a number not before start'});
  }
  if (typeof text !== 'string' || !text.trim()) {
    issues.push({path: `${path}.text`, message: 'must be a non-empty string'});
  }
  if (recap !== undefined && typeof recap !== 'string') {
    issues.push({path: `${path}.recap`, message: 'must be a string'});
  }
  if (!isStringArray(entities) || entities.length > LIMITS.maxEntitiesPerCue) {
    issues.push({
      path: `${path}.entities`,
      message: `must be an array of at most ${LIMITS.maxEntitiesPerCue} strings`,
    });
  }
  if (issues.length > before) {
    return undefined;
  }
  return {
    start: start as number,
    end: end as number,
    text: (text as string).slice(0, LIMITS.maxTextLength),
    ...(typeof recap === 'string' ? {recap: recap.slice(0, LIMITS.maxRecapLength)} : {}),
    entities: entities as string[],
  };
};

/** Validates and normalizes a request body; throws `RequestValidationError` listing every issue. */
export const parseContextRequest = (input: unknown): ContextRequest => {
  if (!isObject(input)) {
    throw new RequestValidationError([{path: '$', message: 'must be a JSON object'}]);
  }
  const issues: ValidationIssue[] = [];
  const {
    action,
    boundary,
    cues,
    characters = {},
    futureOnlyEntities = [],
    viewer: rawViewer,
    recapFeedback,
  } = input;

  if (!CONTEXT_ACTIONS.includes(action as ContextAction)) {
    issues.push({path: 'action', message: `must be one of: ${CONTEXT_ACTIONS.join(', ')}`});
  }
  if (!isFiniteNumber(boundary) || boundary < 0 || boundary > LIMITS.maxBoundarySeconds) {
    issues.push({
      path: 'boundary',
      message: `must be a number of seconds between 0 and ${LIMITS.maxBoundarySeconds}`,
    });
  }
  let parsedCues: TimelineCue[] = [];
  if (!Array.isArray(cues) || cues.length > LIMITS.maxCues) {
    issues.push({path: 'cues', message: `must be an array of at most ${LIMITS.maxCues} cues`});
  } else {
    parsedCues = cues
      .map((cue, index) => parseCue(cue, `cues[${index}]`, issues))
      .filter((cue): cue is TimelineCue => cue !== undefined);
  }
  if (!isObject(characters) || !Object.values(characters).every(note => typeof note === 'string')) {
    issues.push({path: 'characters', message: 'must map names to string notes'});
  }
  if (!isStringArray(futureOnlyEntities) || futureOnlyEntities.length > LIMITS.maxFutureOnlyEntities) {
    issues.push({
      path: 'futureOnlyEntities',
      message: `must be an array of at most ${LIMITS.maxFutureOnlyEntities} strings`,
    });
  }
  const viewer = rawViewer === undefined ? undefined : parseViewer(rawViewer, issues);
  if (recapFeedback !== undefined && !RECAP_FEEDBACKS.includes(recapFeedback as RecapFeedback)) {
    issues.push({path: 'recapFeedback', message: `must be one of: ${RECAP_FEEDBACKS.join(', ')}`});
  }
  if (recapFeedback !== undefined && action !== 'recap') {
    issues.push({path: 'recapFeedback', message: 'is only supported for recap'});
  }
  if (recapFeedback !== undefined && !viewer) {
    issues.push({path: 'viewer', message: 'is required when recapFeedback is provided'});
  }
  if (issues.length) {
    throw new RequestValidationError(issues);
  }

  // Defence in depth: the app never sends cues after the boundary, but drop any that arrive.
  const visibleCues = parsedCues
    .filter(cue => cue.start <= (boundary as number))
    .sort((left, right) => left.start - right.start)
    .slice(-LIMITS.cuesSentToModel);
  // Character notes are only kept for names that already appear in the visible cues.
  const introduced = new Set(visibleCues.flatMap(cue => cue.entities));
  return {
    action: action as ContextAction,
    boundary: boundary as number,
    cues: visibleCues,
    characters: Object.fromEntries(
      Object.entries(characters as Record<string, string>)
        .filter(([name]) => introduced.has(name))
        .map(([name, note]) => [name, note.slice(0, LIMITS.maxCharacterNoteLength)]),
    ),
    futureOnlyEntities: futureOnlyEntities as string[],
    ...(viewer ? {viewer} : {}),
    ...(recapFeedback !== undefined ? {recapFeedback: recapFeedback as RecapFeedback} : {}),
  };
};
