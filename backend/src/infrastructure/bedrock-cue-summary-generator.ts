import {BedrockRuntimeClient, ConverseCommand} from '@aws-sdk/client-bedrock-runtime';
import {z} from 'zod';
import type {CueSummaryGenerator} from '../pipeline/cue-manifest-builder.ts';
import type {ParsedWebVttCue} from '../pipeline/webvtt.ts';

const generatedSummarySchema = z.object({summary: z.string().trim().min(1).max(500)}).strict();

const jsonObjectsIn = (value: string): string[] => {
  const objects: string[] = [];
  let start = -1;
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (start === -1) {
      if (char === '{') {
        start = index;
        depth = 1;
      }
      continue;
    }
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        objects.push(value.slice(start, index + 1));
        start = -1;
      }
    }
  }
  return objects;
};

/** Rejects non-contract Bedrock output before it becomes a persisted artifact. */
export const parseGeneratedCueSummary = (output: string) => {
  const candidates = [output.trim(), ...jsonObjectsIn(output).reverse()];
  for (const candidate of candidates) {
    try {
      return generatedSummarySchema.parse(JSON.parse(candidate)).summary.replace(/\s+/g, ' ').trim();
    } catch {
      // Try the next complete JSON object; model chatter never becomes a summary.
    }
  }
  throw new Error('Bedrock cue generation did not return a valid JSON summary');
};

const promptFor = (cue: ParsedWebVttCue) => `Create one concise, factual scene summary from exactly one timed caption or metadata segment.

Hard rules:
- Use only the segment below. It is the complete allowed evidence.
- Do not infer, predict, foreshadow, or mention events outside it.
- Do not use words such as "later", "next", "eventually", or "will".
- Use present tense, plain English, and at most 24 words.
- Return strict JSON only: {"summary":"..."}

Timed segment [${cue.start.toFixed(3)}-${cue.end.toFixed(3)}]:
${cue.text}`;

/**
 * The ingest model is deliberately separate from the interactive Strands
 * agent. It receives one source cue at a time and cannot see later text.
 */
export const createBedrockCueSummaryGenerator = ({
  modelId,
  region,
  client = new BedrockRuntimeClient(region ? {region} : {}),
}: {
  modelId: string;
  region?: string;
  client?: Pick<BedrockRuntimeClient, 'send'>;
}): CueSummaryGenerator => ({
  modelId,
  async generate(cue) {
    const response = await client.send(
      new ConverseCommand({
        modelId,
        messages: [{role: 'user', content: [{text: promptFor(cue)}]}],
        inferenceConfig: {maxTokens: 90, temperature: 0},
      }),
    );
    const text =
      response.output?.message?.content
        ?.flatMap(block => ('text' in block && typeof block.text === 'string' ? [block.text] : []))
        .join('') ?? '';
    return parseGeneratedCueSummary(text);
  },
});
