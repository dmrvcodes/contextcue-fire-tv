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
  // Scenes that had started by the boundary, out of the whole timeline.
  scenesUsed: number;
  scenesTotal: number;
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

// Describes every character on screen in the current cue from the catalog.
const describeCharacters = (entities: string[]) =>
  entities
    .map(name => (characters[name] ? `${name} is ${characters[name]}.` : `This is ${name}.`))
    .join(' ');

const labels: Record<ContextAction, string> = {
  recap: 'CATCH ME UP',
  who: "WHO'S THAT?",
  simplify: 'EXPLAIN SIMPLY',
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
    answer = latest?.recap ?? recent.map(({cue}) => cue.text).join(' ');
  } else if (action === 'who' && latest) {
    answer = latest.entities.length
      ? describeCharacters(latest.entities)
      : 'No characters have appeared on screen yet.';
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
    evidence: 'On-device fallback · reviewed scene notes, no network needed',
    boundary,
    sourceCueIndexes: recent.map(({index}) => index),
    scenesUsed: visible.length,
    scenesTotal: timeline.length,
  };
};
