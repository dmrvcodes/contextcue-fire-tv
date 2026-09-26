import {BedrockRuntimeClient, ConverseCommand} from '@aws-sdk/client-bedrock-runtime';
import {buildPrompt, parseModelJson} from '../src/prompt.mjs';

const request = {
  action: 'recap',
  boundary: 54,
  cues: [
    {start: 0, end: 25, text: 'A peaceful forest wakes at sunrise.'},
    {start: 25, end: 55, text: 'Bunny leaves his burrow and enjoys the morning.'},
  ],
  futureOnlyEntities: ['Frank', 'Rinky', 'Gamera'],
};

const modelId = process.env.MODEL_ID || 'amazon.nova-lite-v1:0';
const client = new BedrockRuntimeClient({region: process.env.AWS_REGION || 'us-east-1'});
const result = await client.send(
  new ConverseCommand({
    modelId,
    messages: [{role: 'user', content: [{text: buildPrompt(request)}]}],
    inferenceConfig: {maxTokens: 160, temperature: 0.1},
  }),
);
const parsed = parseModelJson(result.output?.message?.content?.[0]?.text || '');
console.log(JSON.stringify({modelId, parsed}, null, 2));
