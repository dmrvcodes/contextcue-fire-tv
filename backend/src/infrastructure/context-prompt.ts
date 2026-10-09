import {
  CONFIDENCE_LEVELS,
  type CandidateAnswer,
  type Confidence,
  type ContextRequest,
  type TimelineCue,
} from '../domain/context.types.ts';
import {recapStyleInstruction} from '../domain/viewer-preferences.ts';

const actionInstruction = (request: ContextRequest): string => ({
  recap:
    `Catch up a viewer who was interrupted, the way a friend would. ${recapStyleInstruction(request.recapPreference)} Present tense, plain words. Never start with "Right now" or "So far" and do not open with scene-setting such as "In a peaceful forest". Base it on the reviewed summary below and use no facts that are not in it or in the cues.`,
  who: 'Answer "Who\'s that?" for the LATEST cue only. For each character on screen in the latest cue, write one short sentence that gives the name and the description from the character notes. Do not repeat the question. Do not mention any other character.',
})[request.action];

const formatCue = (cue: TimelineCue) =>
  `[${cue.start}-${cue.end}] ${cue.text}${cue.entities.length ? ` (on screen: ${cue.entities.join(', ')})` : ''}`;

const formatCharacters = (characters: Record<string, string>) => {
  const entries = Object.entries(characters);
  return entries.length
    ? entries.map(([name, description]) => `- ${name}: ${description}`).join('\n')
    : '- none introduced yet';
};

export const buildPrompt = (request: ContextRequest) => {
  const latest = request.cues.at(-1);
  return `You are ContextCue, a spoiler-safe TV assistant.
Playback boundary: ${request.boundary} seconds.
Task: ${actionInstruction(request)}

Hard rules:
1. Use only the timeline cues and character notes below. They are all at or before the boundary.
2. Never mention future events, future-only characters, endings, twists, or predictions.
3. Never invent motives or relationships (such as friends or family) that the cues do not state.
4. The answer must fit on a TV card.
5. Return strict JSON only: {"answer":"...","confidence":"high|medium|low"}

Character notes (already introduced):
${formatCharacters(request.characters)}

Timeline cues:
${request.cues.map(formatCue).join('\n')}

Latest cue:
${latest ? formatCue(latest) : 'none yet'}

Reviewed summary of the story so far:
${latest?.recap ?? 'none yet'}`;
};

const isConfidence = (value: unknown): value is Confidence =>
  CONFIDENCE_LEVELS.includes(value as Confidence);

/**
 * Some models prepend an internal reasoning tag despite the JSON-only contract.
 * Collect complete JSON objects without interpreting any surrounding prose; the
 * latest object is the final answer emitted after a tool result.
 */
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
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        quoted = false;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        objects.push(value.slice(start, index + 1));
        start = -1;
      }
    }
  }
  return objects;
};

/** Reads the model's JSON reply; `undefined` when it is not the agreed shape. */
export const parseCandidate = (text: string): CandidateAnswer | undefined => {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const candidates = [cleaned, ...jsonObjectsIn(cleaned).reverse()];
  for (const value of candidates) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      continue;
    }
    if (typeof parsed !== 'object' || parsed === null) {
      continue;
    }
    const {answer, confidence, groundedCueIds} = parsed as Record<string, unknown>;
    if (typeof answer !== 'string') {
      continue;
    }
    if (groundedCueIds !== undefined && (!Array.isArray(groundedCueIds) || groundedCueIds.some(id => typeof id !== 'string'))) {
      continue;
    }
    return {
      answer,
      ...(isConfidence(confidence) ? {confidence} : {}),
      ...(groundedCueIds ? {groundedCueIds} : {}),
    };
  }
  return undefined;
};
