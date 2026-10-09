import type {APIGatewayProxyResult} from 'aws-lambda';
import {
  CueManifestNotFoundError,
  CueManifestUnavailableError,
  MalformedJsonError,
  RequestValidationError,
  UpstreamError,
  type ValidationIssue,
} from '../domain/context.errors.ts';

// The only client is the native Vega app, which is not subject to CORS. The
// wildcard just lets the demo API be exercised from a browser; a production
// deployment would sit behind authentication and name its origins.
const CORS_HEADERS = {'access-control-allow-origin': '*'};

export const jsonResponse = (
  statusCode: number,
  body: unknown,
  requestId: string,
  headers: Record<string, string> = {},
): APIGatewayProxyResult => ({
  statusCode,
  headers: {
    'content-type': 'application/json',
    'x-request-id': requestId,
    ...CORS_HEADERS,
    ...headers,
  },
  body: JSON.stringify(body),
});

export interface ErrorDescription {
  status: number;
  code: string;
  message: string;
  issues?: ValidationIssue[];
  headers?: Record<string, string>;
}

/** Caller mistakes are 4xx; provider failures are 429/502/504; our own bugs are 500. */
export const describeError = (error: unknown): ErrorDescription => {
  if (error instanceof MalformedJsonError) {
    return {status: 400, code: error.code, message: error.message};
  }
  if (error instanceof RequestValidationError) {
    return {status: 422, code: error.code, message: 'Request does not match the contract', issues: error.issues};
  }
  if (error instanceof CueManifestNotFoundError) {
    return {status: 404, code: error.code, message: error.message};
  }
  if (error instanceof CueManifestUnavailableError) {
    return {status: 503, code: error.code, message: error.message, headers: {'retry-after': '1'}};
  }
  if (error instanceof UpstreamError) {
    switch (error.failure) {
      case 'throttled':
        return {
          status: 429,
          code: 'upstream_throttled',
          message: 'The model is busy; retry shortly',
          headers: {'retry-after': '1'},
        };
      case 'timeout':
        return {status: 504, code: 'upstream_timeout', message: 'The model did not answer in time'};
      case 'unavailable':
        return {status: 502, code: 'upstream_unavailable', message: 'The model provider is unavailable'};
    }
  }
  return {status: 500, code: 'internal_error', message: 'Unexpected server error'};
};

export const errorResponse = (description: ErrorDescription, requestId: string) =>
  jsonResponse(
    description.status,
    {
      error: {
        code: description.code,
        message: description.message,
        requestId,
        ...(description.issues ? {issues: description.issues} : {}),
      },
    },
    requestId,
    description.headers,
  );
