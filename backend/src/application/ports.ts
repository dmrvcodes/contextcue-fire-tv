import type {CandidateAnswer, ContextRequest} from '../domain/context.types.ts';

/** Produces a candidate answer. Implementations throw `UpstreamError` on provider failures. */
export interface ContextGenerator {
  readonly modelId: string;
  /** Resolves to `undefined` when the model replied but its output was unusable. */
  generate(request: ContextRequest): Promise<CandidateAnswer | undefined>;
}

export type LogFields = Record<string, unknown>;

export interface Logger {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}
