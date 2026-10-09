import {characters, timeline} from '../media/demoMedia';
import type {ViewerRecapPreference} from './viewerPreferences';

export type ContextAction = 'recap' | 'who';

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
  recapPreference?: ViewerRecapPreference;
  preferenceSource?: 'default' | 'memory' | 'feedback';
  preferencePersisted?: boolean;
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
};

const limitWords = (value: string, limit: number) => {
  const words = value.trim().split(/\s+/);
  return words.length > limit ? `${words.slice(0, limit).join(' ')}…` : value;
};

const firstSentence = (value: string) => value.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? value;

// Fallback copy is still viewer-facing. Keep it inside the card without
// cutting through a reviewed sentence when the network is unavailable.
const completeSentencesWithin = (values: string[], limit: number) => {
  const selected: string[] = [];
  let remaining = limit;
  for (const value of values) {
    const sentence = value.trim();
    const words = sentence.split(/\s+/).filter(Boolean);
    if (words.length > 0 && words.length <= remaining) {
      selected.push(sentence);
      remaining -= words.length;
    }
  }
  return selected.join(' ') || limitWords(firstSentence(values[0] ?? ''), limit);
};

const fallbackRecap = (
  recent: ReturnType<typeof cuesAtBoundary>,
  preference: ViewerRecapPreference | undefined,
) => {
  const latest = recent.at(-1)?.cue;
  const standard = latest?.recap ?? recent.map(({cue}) => cue.text).join(' ');
  if (preference?.recapDepth === 'quick') {
    return limitWords(firstSentence(standard), 14);
  }
  if (preference?.recapDepth === 'detailed') {
    const currentFirst = [latest, ...recent.slice(0, -1).reverse().map(({cue}) => cue)].filter(
      (cue): cue is NonNullable<typeof cue> => cue !== undefined,
    );
    return completeSentencesWithin(currentFirst.map(cue => cue.recap ?? cue.text), 30);
  }
  return limitWords(standard, 22);
};

export const createContextResponse = (
  action: ContextAction,
  boundary: number,
  preference?: ViewerRecapPreference,
): ContextResponse => {
  const visible = cuesAtBoundary(boundary);
  const recent = visible.slice(-3);
  const latest = recent.at(-1)?.cue;

  let answer = 'The story is just beginning. Keep watching to learn more.';
  if (action === 'recap' && recent.length) {
    answer = fallbackRecap(recent, preference);
  } else if (action === 'who' && latest) {
    answer = latest.entities.length
      ? describeCharacters(latest.entities)
      : 'No characters have appeared on screen yet.';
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
    ...(action === 'recap' && preference ? {recapPreference: preference} : {}),
  };
};
