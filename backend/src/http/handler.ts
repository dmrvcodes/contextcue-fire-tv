import {randomUUID} from 'node:crypto';
import type {APIGatewayProxyEvent, APIGatewayProxyResult, Context} from 'aws-lambda';
import type {GenerateContextCue} from '../application/generate-context-cue.ts';
import type {LoadContextRequest} from '../application/load-context-request.ts';
import type {Logger} from '../application/ports.ts';
import {MalformedJsonError} from '../domain/context.errors.ts';
import {parseContextRequest} from './context-request.schema.ts';
import {describeError, errorResponse, jsonResponse} from './response.ts';

const readJsonBody = (event: APIGatewayProxyEvent): unknown => {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
    : event.body ?? '';
  try {
    return JSON.parse(raw);
  } catch {
    throw new MalformedJsonError();
  }
};

export type ContextHandler = (
  event: APIGatewayProxyEvent,
  context?: Pick<Context, 'awsRequestId'>,
) => Promise<APIGatewayProxyResult>;

export const createHandler =
  ({
    generateContextCue,
    loadContextRequest,
    logger,
    modelId,
  }: {
    generateContextCue: GenerateContextCue;
    loadContextRequest: LoadContextRequest;
    logger: Logger;
    modelId: string;
  }): ContextHandler =>
  async (event, context) => {
    const requestId = event.requestContext?.requestId ?? context?.awsRequestId ?? randomUUID();
    const log = logger.child({requestId});
    const startedAt = Date.now();
    try {
      const request = await loadContextRequest(parseContextRequest(readJsonBody(event)));
      const cue = await generateContextCue(request);
      log.info('context_cue_served', {
        action: request.action,
        boundary: request.boundary,
        sourceCueCount: cue.sourceCueCount,
        modelInvoked: cue.modelInvoked,
        confidence: cue.confidence,
        rejectedBecause: cue.rejectedBecause,
        preferenceSource: cue.recapPreference?.source,
        preferencePersisted: cue.recapPreference?.persisted,
        latencyMs: Date.now() - startedAt,
      });
      return jsonResponse(
        200,
        {
          answer: cue.answer,
          confidence: cue.confidence,
          spoilerSafe: cue.spoilerSafe,
          boundary: cue.boundary,
          sourceCueCount: cue.sourceCueCount,
          model: modelId,
          ...(cue.recapPreference
            ? {
                recapPreference: cue.recapPreference.preference,
                preferenceSource: cue.recapPreference.source,
                preferencePersisted: cue.recapPreference.persisted,
              }
            : {}),
          requestId,
        },
        requestId,
      );
    } catch (error) {
      const description = describeError(error);
      const fields = {
        status: description.status,
        code: description.code,
        issues: description.issues,
        error: error instanceof Error ? error.message : String(error),
        latencyMs: Date.now() - startedAt,
      };
      if (description.status >= 500) {
        log.error('context_cue_failed', fields);
      } else {
        log.warn('context_cue_rejected', fields);
      }
      return errorResponse(description, requestId);
    }
  };
