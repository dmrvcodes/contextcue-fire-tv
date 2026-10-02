import {BedrockRuntimeClient} from '@aws-sdk/client-bedrock-runtime';
import {createGenerateContextCue} from './application/generate-context-cue.ts';
import {createHandler} from './http/handler.ts';
import {createBedrockContextGenerator} from './infrastructure/bedrock-context-generator.ts';
import {createJsonLogger} from './infrastructure/json-logger.ts';

// Built once per Lambda container and reused across warm invocations.
const modelId = process.env.MODEL_ID ?? 'amazon.nova-lite-v1:0';
// The Vega app gives up after 7 s, so the model must answer or fail well before that.
const timeoutMs = Number(process.env.BEDROCK_TIMEOUT_MS ?? 6000);

const logger = createJsonLogger({service: 'contextcue-api', modelId});

const generator = createBedrockContextGenerator({
  client: new BedrockRuntimeClient({maxAttempts: 2}),
  modelId,
  timeoutMs,
  logger,
});

export const handler = createHandler({
  generateContextCue: createGenerateContextCue({generator}),
  logger,
  modelId,
});
