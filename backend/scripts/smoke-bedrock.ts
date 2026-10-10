// Calls the real model through the production Strands agent and Spoiler Guard at 0:54.
// Usage: AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run smoke:bedrock
import {readFileSync} from 'node:fs';
import {createGenerateContextCue} from '../src/application/generate-context-cue.ts';
import {contextRequestFromManifest} from '../src/application/load-context-request.ts';
import {parseCueManifest} from '../src/domain/cue-manifest.ts';
import type {ContextAction} from '../src/domain/context.types.ts';
import {createJsonLogger} from '../src/infrastructure/json-logger.ts';
import {createStrandsTemporalAgent} from '../src/infrastructure/strands-temporal-agent.ts';

const manifest = parseCueManifest(
  JSON.parse(readFileSync(new URL('../../assets/manifests/contextcue-demo.json', import.meta.url), 'utf8')),
);

const boundary = Number(process.env.BOUNDARY ?? 54);
const action = (process.env.ACTION ?? 'recap') as ContextAction;
const request = contextRequestFromManifest({
  action,
  assetId: manifest.assetId,
  boundary,
}, manifest);

const modelId = process.env.MODEL_ID ?? 'us.amazon.nova-lite-v1:0';
const generator = createStrandsTemporalAgent({
  modelId,
  timeoutMs: 5500,
  region: process.env.AWS_REGION ?? 'us-east-1',
  logger: createJsonLogger({script: 'smoke-temporal-agent'}),
});

const result = await createGenerateContextCue({generator})(request);
console.log(JSON.stringify({modelId, action, boundary, result}, null, 2));
