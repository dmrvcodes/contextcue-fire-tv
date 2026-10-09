import {z} from 'zod';
import type {TimelineCue} from './context.types.ts';

export const CUE_MANIFEST_SCHEMA_VERSION = 1 as const;

export interface CueSourceEvidence {
  vttCueIds: string[];
  sourceTextSha256: string;
}

export interface ManifestCue extends TimelineCue {
  id: string;
  recap: string;
  source: CueSourceEvidence;
}

/**
 * A versioned, per-title artifact made during catalog ingest. The API reads it
 * from private S3; it is intentionally not provided by the TV client.
 */
export interface CueManifest {
  schemaVersion: typeof CUE_MANIFEST_SCHEMA_VERSION;
  assetId: string;
  generatedAt: string;
  pipeline: {
    name: 'ContextCue Cue Generation Pipeline';
    modelId: string;
    sourceFormat: 'webvtt';
    generationMode: 'bounded-per-segment';
  };
  characters: Record<string, string>;
  cues: ManifestCue[];
}

const timestamp = z.number().finite().nonnegative();

const cueSchema = z
  .object({
    id: z.string().min(1).max(128),
    start: timestamp,
    end: timestamp,
    text: z.string().trim().min(1).max(2_000),
    recap: z.string().trim().min(1).max(500),
    entities: z.array(z.string().trim().min(1).max(100)).max(20),
    source: z.object({
      vttCueIds: z.array(z.string().trim().min(1).max(128)).min(1).max(20),
      sourceTextSha256: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  })
  .strict()
  .superRefine((cue, context) => {
    if (cue.end <= cue.start) {
      context.addIssue({code: 'custom', message: 'end must be after start', path: ['end']});
    }
  });

const manifestSchema = z
  .object({
    schemaVersion: z.literal(CUE_MANIFEST_SCHEMA_VERSION),
    assetId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/),
    generatedAt: z.string().datetime({offset: true}),
    pipeline: z
      .object({
        name: z.literal('ContextCue Cue Generation Pipeline'),
        modelId: z.string().trim().min(1).max(200),
        sourceFormat: z.literal('webvtt'),
        generationMode: z.literal('bounded-per-segment'),
      })
      .strict(),
    characters: z.record(z.string().min(1).max(100), z.string().trim().min(1).max(300)),
    cues: z.array(cueSchema).min(1).max(10_000),
  })
  .strict();

const assertTemporalOrdering = (manifest: CueManifest) => {
  const knownCharacters = new Set(Object.keys(manifest.characters));
  const cueIds = new Set<string>();
  let previousEnd = -1;
  manifest.cues.forEach((cue, index) => {
    if (cueIds.has(cue.id)) {
      throw new Error(`cue manifest contains duplicate cue id ${cue.id}`);
    }
    cueIds.add(cue.id);
    if (cue.start < previousEnd) {
      throw new Error(`cue manifest is not chronological at cue ${cue.id}`);
    }
    previousEnd = cue.end;
    cue.entities.forEach(entity => {
      if (!knownCharacters.has(entity)) {
        throw new Error(`cue ${cue.id} references character not in catalog: ${entity}`);
      }
    });
    if (index === 0 && cue.start < 0) {
      throw new Error('cue manifest starts before zero');
    }
  });
  return manifest;
};

/** Parses and validates untrusted JSON before it can become model context. */
export const parseCueManifest = (input: unknown): CueManifest =>
  assertTemporalOrdering(manifestSchema.parse(input) as CueManifest);

export const cueManifestKeyFor = (assetId: string, prefix = 'manifests/') => {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(assetId)) {
    throw new Error('asset id contains unsupported characters');
  }
  return `${prefix.replace(/^\/+|\/+$/g, '')}/${assetId}.json`;
};
