export interface ValidationIssue {
  path: string;
  message: string;
}

/** The request body is not JSON at all. */
export class MalformedJsonError extends Error {
  readonly code = 'malformed_json';

  constructor() {
    super('Request body must be valid JSON');
    this.name = 'MalformedJsonError';
  }
}

/** The request is JSON but does not match the context request contract. */
export class RequestValidationError extends Error {
  readonly code = 'invalid_request';
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    super(`Invalid request: ${issues.map(({path, message}) => `${path} ${message}`).join('; ')}`);
    this.name = 'RequestValidationError';
    this.issues = issues;
  }
}

/** The requested title has no deployed cue manifest. */
export class CueManifestNotFoundError extends Error {
  readonly code = 'cue_manifest_not_found';

  constructor() {
    super('No cue manifest is available for this title');
    this.name = 'CueManifestNotFoundError';
  }
}

/** The title manifest could not be safely read or validated. */
export class CueManifestUnavailableError extends Error {
  readonly code = 'cue_manifest_unavailable';

  constructor(cause?: unknown) {
    super('The cue manifest is temporarily unavailable', {cause});
    this.name = 'CueManifestUnavailableError';
  }
}

export type UpstreamFailure = 'throttled' | 'timeout' | 'unavailable';

/** The model provider could not produce an answer. Never the caller's fault. */
export class UpstreamError extends Error {
  readonly code = 'upstream_error';
  readonly failure: UpstreamFailure;

  constructor(failure: UpstreamFailure, cause?: unknown) {
    super(`Model provider ${failure}`, {cause});
    this.name = 'UpstreamError';
    this.failure = failure;
  }
}
