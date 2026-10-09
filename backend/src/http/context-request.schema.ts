import {RequestValidationError, type ValidationIssue} from '../domain/context.errors.ts';
import {
  CONTEXT_ACTIONS,
  RECAP_FEEDBACKS,
  type ContextAction,
  type ContextRequestEnvelope,
  type RecapFeedback,
  type ViewerSession,
} from '../domain/context.types.ts';

export const LIMITS = {
  // Live streams can run for days; anything beyond a week is a client bug.
  maxBoundarySeconds: 7 * 24 * 3600,
  maxAssetIdLength: 128,
} as const;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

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

/** Validates and normalizes a request body; throws `RequestValidationError` listing every issue. */
export const parseContextRequest = (input: unknown): ContextRequestEnvelope => {
  if (!isObject(input)) {
    throw new RequestValidationError([{path: '$', message: 'must be a JSON object'}]);
  }
  const issues: ValidationIssue[] = [];
  const {
    action,
    assetId,
    boundary,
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
  if (
    typeof assetId !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(assetId) ||
    assetId.length > LIMITS.maxAssetIdLength
  ) {
    issues.push({path: 'assetId', message: 'must be a supported title identifier'});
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

  return {
    action: action as ContextAction,
    assetId: assetId as string,
    boundary: boundary as number,
    ...(viewer ? {viewer} : {}),
    ...(recapFeedback !== undefined ? {recapFeedback: recapFeedback as RecapFeedback} : {}),
  };
};
