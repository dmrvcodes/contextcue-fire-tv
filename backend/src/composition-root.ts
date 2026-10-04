import {createGenerateContextCue} from './application/generate-context-cue.ts';
import {createHandler} from './http/handler.ts';
import {createJsonLogger} from './infrastructure/json-logger.ts';
import {createStrandsTemporalAgent} from './infrastructure/strands-temporal-agent.ts';

// Built once per Lambda container and reused across warm invocations.
const modelId = process.env.MODEL_ID ?? 'amazon.nova-lite-v1:0';
// The Vega app gives up after 7 s, so the model must answer or fail well before that.
const timeoutMs = Number(process.env.TEMPORAL_AGENT_TIMEOUT_MS ?? 5500);

const logger = createJsonLogger({service: 'contextcue-api', modelId});

const generator = createStrandsTemporalAgent({
  modelId,
  timeoutMs,
  region: process.env.AWS_REGION,
  logger,
});

export const handler = createHandler({
  generateContextCue: createGenerateContextCue({generator}),
  logger,
  modelId,
});
