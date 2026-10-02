import {
  CONFIDENCE_LEVELS,
  type CandidateAnswer,
  type Confidence,
  type ContextAction,
  type ContextRequest,
  type TimelineCue,
} from '../domain/context.types.ts';

const actionInstruction: Record<ContextAction, string> = {
  recap:
    'Catch up a viewer who was interrupted, the way a friend would. Exactly 2 short sentences, at most 24 words in total: first what is happening right now, then the most important thing that has happened so far. Present tense, plain words. Never start with "Right now" or "So far" and do not open with scene-setting such as "In a peaceful forest". Base it on the reviewed summary below and use no facts that are not in it or in the cues.',
  who: 'Answer "Who\'s that?" for the LATEST cue only. For each character on screen in the latest cue, write one short sentence that gives the name and the description from the character notes. Do not repeat the question. Do not mention any other character.',
};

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
Task: ${actionInstruction[request.action]}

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

/** Reads the model's JSON reply; `undefined` when it is not the agreed shape. */
export const parseCandidate = (text: string): CandidateAnswer | undefined => {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return undefined;
  }
  const {answer, confidence} = parsed as Record<string, unknown>;
  if (typeof answer !== 'string') {
    return undefined;
  }
  return isConfidence(confidence) ? {answer, confidence} : {answer};
};
