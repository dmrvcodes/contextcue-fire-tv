export type ContextAction = 'recap' | 'who' | 'simplify';

export interface TimelineCue {
  start: number;
  end: number;
  text: string;
  entities: string[];
}

export interface ContextResponse {
  action: ContextAction;
  label: string;
  answer: string;
  evidence: string;
  boundary: number;
  sourceCueIndexes: number[];
}

// The final demo will replace this reviewed scene map with a WebVTT track.
export const timeline: TimelineCue[] = [
  {start: 0, end: 25, text: 'A peaceful forest wakes at sunrise.', entities: []},
  {start: 25, end: 55, text: 'Big Buck Bunny leaves his burrow and enjoys the morning.', entities: ['Bunny']},
  {start: 55, end: 90, text: 'Three small animals interrupt the calm and tease Bunny.', entities: ['Bunny', 'Frank', 'Rinky', 'Gamera']},
  {start: 90, end: 135, text: 'Bunny realizes the group is deliberately causing trouble.', entities: ['Bunny', 'Frank', 'Rinky', 'Gamera']},
  {start: 135, end: 180, text: 'Bunny begins making a plan to stop the harassment.', entities: ['Bunny']},
  {start: 180, end: 240, text: 'The plan is put into action using the forest around them.', entities: ['Bunny', 'Frank']},
  {start: 240, end: 360, text: 'The conflict is resolved and the forest becomes calm again.', entities: ['Bunny']},
];

export const cuesAtBoundary = (boundary: number) =>
  timeline
    .map((cue, index) => ({cue, index}))
    .filter(({cue}) => cue.start <= boundary);

export const futureOnlyEntities = (boundary: number) => {
  const past = new Set(cuesAtBoundary(boundary).flatMap(({cue}) => cue.entities));
  const future = new Set(
    timeline.filter(cue => cue.start > boundary).flatMap(cue => cue.entities),
  );
  return [...future].filter(entity => !past.has(entity));
};

export const passesSpoilerGuard = (answer: string, boundary: number) =>
  futureOnlyEntities(boundary).every(
    entity => !answer.toLocaleLowerCase().includes(entity.toLocaleLowerCase()),
  );

const labels: Record<ContextAction, string> = {
  recap: 'WHAT DID I MISS?',
  who: 'WHO IS THIS?',
  simplify: 'SIMPLIFIED',
};

export const createContextResponse = (
  action: ContextAction,
  boundary: number,
): ContextResponse => {
  const visible = cuesAtBoundary(boundary);
  const recent = visible.slice(-3);
  const latest = recent.at(-1)?.cue;
  const known = [...new Set(visible.flatMap(({cue}) => cue.entities))];

  let answer = 'The story is just beginning. Keep watching to learn more.';
  if (action === 'recap' && recent.length) {
    answer = recent.map(({cue}) => cue.text).join(' ');
  } else if (action === 'who' && known.length) {
    answer = `${known.at(-1)} is one of the characters already introduced in this scene.`;
  } else if (action === 'simplify' && latest) {
    answer = `In simple terms: ${latest.text.replace('deliberately causing trouble', 'being mean on purpose')}`;
  }

  if (!passesSpoilerGuard(answer, boundary)) {
    answer = 'I cannot answer that yet without revealing something from later.';
  }

  return {
    action,
    label: labels[action],
    answer,
    evidence: recent.length
      ? `Based only on ${recent.length} cue${recent.length === 1 ? '' : 's'} available before ${Math.floor(boundary)}s.`
      : 'No earlier cues are available yet.',
    boundary,
    sourceCueIndexes: recent.map(({index}) => index),
  };
};
