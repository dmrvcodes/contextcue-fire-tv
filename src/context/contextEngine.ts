import {characters, timeline} from '../media/demoMedia';

export type {TimelineCue} from '../media/demoMedia';

export type ContextAction = 'recap' | 'who' | 'simplify';

export interface ContextResponse {
  action: ContextAction;
  label: string;
  answer: string;
  evidence: string;
  boundary: number;
  sourceCueIndexes: number[];
}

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

const joinNames = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : names[0];

// Names the characters on screen in the current cue, most recently introduced first.
const describeCharacters = (entities: string[]) => {
  const [first, ...others] = [...entities].reverse();
  const intro = characters[first] ? `${first} is ${characters[first]}.` : `This is ${first}.`;
  return others.length ? `${intro} Also in this scene: ${joinNames(others.reverse())}.` : intro;
};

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

  let answer = 'The story is just beginning. Keep watching to learn more.';
  if (action === 'recap' && recent.length) {
    answer = recent.map(({cue}) => cue.text).join(' ');
  } else if (action === 'who' && latest?.entities.length) {
    answer = describeCharacters(latest.entities);
  } else if (action === 'simplify' && latest) {
    answer = `In simple terms: ${latest.simple ?? latest.text}`;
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
