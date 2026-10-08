import {randomUUID} from 'node:crypto';
import {
  BedrockAgentCoreClient,
  CreateEventCommand,
  ListEventsCommand,
} from '@aws-sdk/client-bedrock-agentcore';
import type {Logger, ViewerPreferenceStore} from '../application/ports.ts';
import type {ViewerRecapPreference, ViewerSession} from '../domain/context.types.ts';

const EVENT_TYPE = 'contextcue.recap-preference.v1';
const SCHEMA_VERSION = 1;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPreference = (value: unknown): value is ViewerRecapPreference =>
  isObject(value) &&
  (value.recapDepth === 'quick' || value.recapDepth === 'standard' || value.recapDepth === 'detailed') &&
  (value.languageComplexity === 'simple' || value.languageComplexity === 'standard');

export const preferenceFromMemoryPayload = (payload: unknown): ViewerRecapPreference | undefined => {
  if (!isObject(payload) || !isObject(payload.json) || !isObject(payload.json.content)) {
    return undefined;
  }
  const content = payload.json.content;
  return content.schemaVersion === SCHEMA_VERSION && content.eventType === EVENT_TYPE && isPreference(content.preference)
    ? content.preference
    : undefined;
};

export const newestViewerPreference = (events: Array<{eventTimestamp?: Date; payload?: unknown[]}> | undefined) =>
  (events ?? [])
    .slice()
    .sort((left, right) => (right.eventTimestamp?.getTime() ?? 0) - (left.eventTimestamp?.getTime() ?? 0))
    .flatMap(event => event.payload ?? [])
    .map(preferenceFromMemoryPayload)
    .find((preference): preference is ViewerRecapPreference => preference !== undefined);

/**
 * AgentCore is deliberately used as a short-term, session-scoped preference
 * store. We write typed JSON events with extraction disabled: no programme
 * facts, subtitles or model answers enter memory, and reads are immediately
 * consistent enough for the next pause rather than waiting for LLM extraction.
 */
export const createAgentCoreViewerPreferenceStore = ({
  memoryId,
  region,
  logger,
  // A fresh AgentCore connection can take longer than a warm request. This is
  // still safely below the Vega client's 7-second end-to-end interaction limit.
  timeoutMs = 750,
}: {
  memoryId?: string;
  region?: string;
  logger: Logger;
  timeoutMs?: number;
}): ViewerPreferenceStore | undefined => {
  if (!memoryId) {
    logger.warn('agentcore_memory_disabled', {reason: 'missing_memory_id'});
    return undefined;
  }

  const client = new BedrockAgentCoreClient({
    ...(region ? {region} : {}),
    maxAttempts: 1,
  });

  const requestOptions = () => ({abortSignal: AbortSignal.timeout(timeoutMs)});

  const read = async (session: ViewerSession): Promise<ViewerRecapPreference | undefined> => {
    try {
      const output = await client.send(
        new ListEventsCommand({
          memoryId,
          actorId: session.actorId,
          sessionId: session.sessionId,
          includePayloads: true,
          maxResults: 20,
          filter: {
            eventMetadata: [
              {
                left: {metadataKey: 'event-type'},
                operator: 'EQUALS_TO',
                right: {metadataValue: {stringValue: EVENT_TYPE}},
              },
            ],
          },
        }),
        requestOptions(),
      );
      const preference = newestViewerPreference(output.events);
      if (preference) {
        logger.info('agentcore_preference_loaded', {recapDepth: preference.recapDepth, languageComplexity: preference.languageComplexity});
      }
      return preference;
    } catch (error) {
      logger.warn('agentcore_preference_read_failed', {
        error: error instanceof Error ? error.name : 'unknown_error',
      });
      return undefined;
    }
  };

  const write = async (session: ViewerSession, preference: ViewerRecapPreference): Promise<boolean> => {
    try {
      await client.send(
        new CreateEventCommand({
          memoryId,
          actorId: session.actorId,
          sessionId: session.sessionId,
          eventTimestamp: new Date(),
          clientToken: randomUUID(),
          extractionMode: 'SKIP',
          metadata: {'event-type': {stringValue: EVENT_TYPE}},
          payload: [
            {
              json: {
                content: {
                  schemaVersion: SCHEMA_VERSION,
                  eventType: EVENT_TYPE,
                  preference: {
                    recapDepth: preference.recapDepth,
                    languageComplexity: preference.languageComplexity,
                  },
                },
              },
            },
          ],
        }),
        requestOptions(),
      );
      logger.info('agentcore_preference_saved', {
        recapDepth: preference.recapDepth,
        languageComplexity: preference.languageComplexity,
      });
      return true;
    } catch (error) {
      logger.warn('agentcore_preference_write_failed', {
        error: error instanceof Error ? error.name : 'unknown_error',
      });
      return false;
    }
  };

  return {read, write};
};
