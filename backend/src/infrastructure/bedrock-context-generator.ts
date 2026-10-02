import {
  ConverseCommand,
  type ConverseCommandOutput,
} from '@aws-sdk/client-bedrock-runtime';
import type {ContextGenerator, Logger} from '../application/ports.ts';
import {UpstreamError, type UpstreamFailure} from '../domain/context.errors.ts';
import {buildPrompt, parseCandidate} from './context-prompt.ts';

/** The one method of `BedrockRuntimeClient` this adapter needs; easy to fake in tests. */
export interface ConverseClient {
  send(
    command: ConverseCommand,
    options?: {abortSignal?: AbortSignal},
  ): Promise<ConverseCommandOutput>;
}

const FAILURE_BY_ERROR_NAME: Record<string, UpstreamFailure> = {
  ThrottlingException: 'throttled',
  ServiceQuotaExceededException: 'throttled',
  TooManyRequestsException: 'throttled',
  AbortError: 'timeout',
  TimeoutError: 'timeout',
  ModelTimeoutException: 'timeout',
};

/** Maps AWS SDK errors to provider failures; anything unknown counts as unavailable. */
export const toUpstreamError = (error: unknown): UpstreamError => {
  const name = error instanceof Error ? error.name : '';
  return new UpstreamError(FAILURE_BY_ERROR_NAME[name] ?? 'unavailable', error);
};

export const createBedrockContextGenerator = ({
  client,
  modelId,
  timeoutMs,
  logger,
}: {
  client: ConverseClient;
  modelId: string;
  /** Total budget for the call, retries included; keep it below the app's own timeout. */
  timeoutMs: number;
  logger: Logger;
}): ContextGenerator => ({
  modelId,
  async generate(request) {
    let output: ConverseCommandOutput;
    try {
      output = await client.send(
        new ConverseCommand({
          modelId,
          messages: [{role: 'user', content: [{text: buildPrompt(request)}]}],
          inferenceConfig: {maxTokens: 160, temperature: 0.1, topP: 0.8},
        }),
        {abortSignal: AbortSignal.timeout(timeoutMs)},
      );
    } catch (error) {
      throw toUpstreamError(error);
    }
    const text = output.output?.message?.content?.[0]?.text ?? '';
    const candidate = parseCandidate(text);
    if (!candidate) {
      logger.warn('model_output_unparseable', {outputLength: text.length});
    }
    return candidate;
  },
});
