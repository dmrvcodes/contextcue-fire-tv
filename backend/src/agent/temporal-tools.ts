import {tool} from '@strands-agents/sdk';
import {z} from 'zod';
import {minimumWordsFor, modelWordTargetFor, requiredDetailedCueIds} from '../domain/spoiler-guard.ts';
import type {ContextAction, ContextRequest, TimelineCue} from '../domain/context.types.ts';

/** Tool names are part of the agent's policy contract and are asserted after every invocation. */
export const TEMPORAL_TOOL_NAMES = {
  watchedTimeline: 'get_watched_timeline',
  visibleCharacters: 'get_visible_characters',
} as const;

export interface TemporalToolAudit {
  watchedTimelineReads: number;
  visibleCharacterReads: number;
}

const noArguments = z.object({}).strict();

const toWatchedCue = ({id, start, end, text, recap, entities}: TimelineCue) => ({
  ...(id ? {id} : {}),
  start,
  end,
  text,
  ...(recap ? {recap} : {}),
  entities,
});

const requiredReadFor = (action: ContextAction) =>
  action === 'recap' ? 'watchedTimelineReads' : 'visibleCharacterReads';

/**
 * Creates request-scoped, read-only tools. The agent never receives raw future
 * timeline data, character notes for unseen people, or a way to fetch them.
 */
export const createTemporalTools = (request: ContextRequest) => {
  const audit: TemporalToolAudit = {watchedTimelineReads: 0, visibleCharacterReads: 0};
  // The HTTP schema has already removed future cues. Keep this local guard as a
  // second boundary in case another caller constructs a ContextRequest directly.
  const watchedCues = request.cues.filter(cue => cue.start <= request.boundary);
  const latestCue = watchedCues.at(-1);

  const watchedTimeline = tool({
    name: TEMPORAL_TOOL_NAMES.watchedTimeline,
    description:
      'Read the reviewed timeline through the viewer playback boundary. Use this before writing a catch-up answer.',
    inputSchema: noArguments,
    callback: () => {
      audit.watchedTimelineReads += 1;
      return {
        playbackBoundarySeconds: request.boundary,
        // Named separately so the model anchors on the playhead instead of
        // retelling every watched cue in order and overrunning the TV card.
        currentMoment: latestCue?.text ?? null,
        reviewedStorySoFar: latestCue?.recap ?? null,
        cues: watchedCues.map(toWatchedCue),
      };
    },
  });

  const visibleCharacters = tool({
    name: TEMPORAL_TOOL_NAMES.visibleCharacters,
    description:
      'Read only the characters visible in the latest watched cue and their already-approved descriptions. Use this before answering who is on screen.',
    inputSchema: noArguments,
    callback: () => {
      audit.visibleCharacterReads += 1;
      const visible = latestCue?.entities ?? [];
      return {
        playbackBoundarySeconds: request.boundary,
        // The action needs identities, not a scene transcript. Omitting the cue
        // text prevents an incidental name in prose from becoming model context.
        latestCueRange: latestCue ? {start: latestCue.start, end: latestCue.end} : null,
        characters: visible.map(name => ({
          name,
          description: request.characters[name] ?? 'is on screen.',
        })),
      };
    },
  });

  return {tools: [watchedTimeline, visibleCharacters], audit};
};

/** The response is invalid when the model did not read the relevant safe source. */
export const usedRequiredTemporalTool = (action: ContextAction, audit: TemporalToolAudit) =>
  audit[requiredReadFor(action)] > 0;

export const temporalResponseContract = (request: Pick<ContextRequest, 'action' | 'recapPreference' | 'cues'>) => {
  const detailed = request.action === 'recap' && request.recapPreference?.recapDepth === 'detailed';
  return {
    action: request.action,
    minWords: minimumWordsFor(request as ContextRequest),
    maxWords: modelWordTargetFor(request as ContextRequest),
    ...(detailed ? {requiredGroundedCueIds: requiredDetailedCueIds(request as ContextRequest)} : {}),
    responseSchema: {
      answer: 'string',
      confidence: 'high | medium | low',
      ...(detailed ? {groundedCueIds: 'string[]'} : {}),
    },
  };
};
