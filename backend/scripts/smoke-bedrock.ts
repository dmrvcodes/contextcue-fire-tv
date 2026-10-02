// Calls the real model through the production adapter and guard at 0:54 of the demo.
// Usage: AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run smoke:bedrock
import {BedrockRuntimeClient} from '@aws-sdk/client-bedrock-runtime';
import {readFileSync} from 'node:fs';
import {createGenerateContextCue} from '../src/application/generate-context-cue.ts';
import type {ContextAction, TimelineCue} from '../src/domain/context.types.ts';
import {parseContextRequest} from '../src/http/context-request.schema.ts';
import {createBedrockContextGenerator} from '../src/infrastructure/bedrock-context-generator.ts';
import {createJsonLogger} from '../src/infrastructure/json-logger.ts';

const demo = JSON.parse(
  readFileSync(new URL('../../src/media/demoPackage.json', import.meta.url), 'utf8'),
) as {cues: TimelineCue[]; characters: Record<string, string>};

const boundary = Number(process.env.BOUNDARY ?? 54);
const action = (process.env.ACTION ?? 'recap') as ContextAction;
const seen = demo.cues.filter(cue => cue.start <= boundary);
const seenNames = new Set(seen.flatMap(cue => cue.entities));

const request = parseContextRequest({
  action,
  boundary,
  cues: seen,
  characters: demo.characters,
  futureOnlyEntities: [
    ...new Set(demo.cues.filter(cue => cue.start > boundary).flatMap(cue => cue.entities)),
  ].filter(name => !seenNames.has(name)),
});

const modelId = process.env.MODEL_ID ?? 'amazon.nova-lite-v1:0';
const generator = createBedrockContextGenerator({
  client: new BedrockRuntimeClient({region: process.env.AWS_REGION ?? 'us-east-1'}),
  modelId,
  timeoutMs: 6000,
  logger: createJsonLogger({script: 'smoke-bedrock'}),
});

const result = await createGenerateContextCue({generator})(request);
console.log(JSON.stringify({modelId, action, boundary, result}, null, 2));
