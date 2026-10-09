import type {ContextRequest, ContextRequestEnvelope} from '../domain/context.types.ts';
import type {CueManifest} from '../domain/cue-manifest.ts';
import type {CueManifestStore} from './ports.ts';

const MAX_CUES_SENT_TO_MODEL = 12;

/**
 * Derives all story data from the trusted, versioned manifest. The client can
 * choose a playhead but cannot add, reorder, or leak future programme context.
 */
export const contextRequestFromManifest = (
  request: ContextRequestEnvelope,
  manifest: CueManifest,
): ContextRequest => {
  if (manifest.assetId !== request.assetId) {
    throw new Error('cue manifest asset id does not match the request');
  }
  const watchedCues = manifest.cues.filter(cue => cue.start <= request.boundary);
  const modelCues = watchedCues.slice(-MAX_CUES_SENT_TO_MODEL);
  const introduced = new Set(modelCues.flatMap(cue => cue.entities));
  const appearedAtAll = new Set(watchedCues.flatMap(cue => cue.entities));
  const futureOnlyEntities = [
    ...new Set(manifest.cues.filter(cue => cue.start > request.boundary).flatMap(cue => cue.entities)),
  ].filter(entity => !appearedAtAll.has(entity));

  return {
    action: request.action,
    boundary: request.boundary,
    cues: modelCues,
    characters: Object.fromEntries(
      Object.entries(manifest.characters).filter(([name]) => introduced.has(name)),
    ),
    futureOnlyEntities,
    ...(request.viewer ? {viewer: request.viewer} : {}),
    ...(request.recapFeedback ? {recapFeedback: request.recapFeedback} : {}),
  };
};

export type LoadContextRequest = (request: ContextRequestEnvelope) => Promise<ContextRequest>;

export const createLoadContextRequest =
  ({manifestStore}: {manifestStore: CueManifestStore}): LoadContextRequest =>
  async request => contextRequestFromManifest(request, await manifestStore.read(request.assetId));
