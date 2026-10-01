const actionInstruction = {
  recap: 'Briefly recap only what the viewer has already seen.',
  who: 'Identify the characters on screen in the latest cue using only already-seen context.',
  simplify: 'Rewrite the latest context in plain, accessible English.',
};

const formatCue = cue =>
  `[${cue.start}-${cue.end}] ${cue.text}${cue.entities?.length ? ` (on screen: ${cue.entities.join(', ')})` : ''}`;

export const buildPrompt = request => `You are ContextCue, a spoiler-safe TV assistant.
Playback boundary: ${request.boundary} seconds.
Task: ${actionInstruction[request.action]}

Hard rules:
1. Use only the timeline cues below. They are all at or before the boundary.
2. Never mention future events, future-only characters, endings, twists, or predictions.
3. Keep the answer under 45 words and suitable for a TV card.
4. Return strict JSON only: {"answer":"...","confidence":"high|medium|low"}

Timeline cues:
${request.cues.map(formatCue).join('\n')}`;

export const parseModelJson = text => {
  const cleaned = String(text).replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
};
