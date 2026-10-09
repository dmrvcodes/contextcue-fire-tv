import type {
  CandidateAnswer,
  ContextRequest,
  ViewerRecapPreference,
  ViewerSession,
} from '../domain/context.types.ts';
import type {CueManifest} from '../domain/cue-manifest.ts';

/** Produces a candidate answer. Implementations throw `UpstreamError` on provider failures. */
export interface ContextGenerator {
  readonly modelId: string;
  /** Resolves to `undefined` when the model replied but its output was unusable. */
  generate(request: ContextRequest): Promise<CandidateAnswer | undefined>;
}

/**
 * Storage for opaque viewer response-style preferences only. Programme facts,
 * subtitles and generated answers are intentionally outside this port.
 */
export interface ViewerPreferenceStore {
  read(session: ViewerSession): Promise<ViewerRecapPreference | undefined>;
  write(session: ViewerSession, preference: ViewerRecapPreference): Promise<boolean>;
}

/** Reads an immutable, validated title manifest from trusted server-side storage. */
export interface CueManifestStore {
  read(assetId: string): Promise<CueManifest>;
}

export type LogFields = Record<string, unknown>;

export interface Logger {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}
