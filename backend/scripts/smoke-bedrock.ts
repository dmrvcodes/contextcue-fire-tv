// Calls the real model through the production Strands agent and Spoiler Guard at 0:54.
// Usage: AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run smoke:bedrock
import {readFileSync} from 'node:fs';
import {createGenerateContextCue} from '../src/application/generate-context-cue.ts';
import type {ContextAction, TimelineCue} from '../src/domain/context.types.ts';
import {parseContextRequest} from '../src/http/context-request.schema.ts';
import {createJsonLogger} from '../src/infrastructure/json-logger.ts';
import {createStrandsTemporalAgent} from '../src/infrastructure/strands-temporal-agent.ts';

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
const generator = createStrandsTemporalAgent({
  modelId,
  timeoutMs: 5500,
  region: process.env.AWS_REGION ?? 'us-east-1',
  logger: createJsonLogger({script: 'smoke-temporal-agent'}),
});

const result = await createGenerateContextCue({generator})(request);
console.log(JSON.stringify({modelId, action, boundary, result}, null, 2));
