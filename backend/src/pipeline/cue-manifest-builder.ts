import {createHash} from 'node:crypto';
import {CUE_MANIFEST_SCHEMA_VERSION, parseCueManifest, type CueManifest} from '../domain/cue-manifest.ts';
import {parseWebVtt, type ParsedWebVttCue} from './webvtt.ts';

export interface CatalogCharacter {
  description: string;
  /** Names or approved title-metadata aliases that can occur in captions. */
  aliases: string[];
}

export type CharacterCatalog = Record<string, CatalogCharacter>;

export interface CueSummaryGenerator {
  readonly modelId: string;
  /** Receives exactly one timed source segment and no later programme text. */
  generate(cue: ParsedWebVttCue): Promise<string>;
}

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const hasAlias = (text: string, alias: string) => {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(text);
};

/**
 * Entity identity comes from the title catalog, not from an unconstrained model
 * guess. A character is eligible only when an approved alias exists in that
 * source segment.
 */
export const entitiesForCue = (text: string, catalog: CharacterCatalog) =>
  Object.entries(catalog)
    .filter(([name, character]) => hasAlias(text, name) || character.aliases.some(alias => hasAlias(text, alias)))
    .map(([name]) => name);

const normalizeSummary = (value: string) => {
  const summary = value.replace(/\s+/g, ' ').trim();
  if (!summary) {
    throw new Error('cue summary generator returned an empty summary');
  }
  if (summary.split(/\s+/).length > 40) {
    throw new Error('cue summary exceeds the 40-word manifest limit');
  }
  return summary;
};

export const buildCueManifest = async ({
  assetId,
  vtt,
  characters,
  generator,
  generatedAt = new Date().toISOString(),
}: {
  assetId: string;
  vtt: string;
  characters: CharacterCatalog;
  generator: CueSummaryGenerator;
  generatedAt?: string;
}): Promise<CueManifest> => {
  const sourceCues = parseWebVtt(vtt);
  const catalogNotes = Object.fromEntries(
    Object.entries(characters).map(([name, character]) => [name, character.description]),
  );
  const cues = [];
  // Serial processing is intentional. It makes each Bedrock request bounded to
  // one VTT unit, gives predictable ingest spend, and avoids burst throttling.
  for (const sourceCue of sourceCues) {
    const recap = normalizeSummary(await generator.generate(sourceCue));
    cues.push({
      id: sourceCue.id,
      start: sourceCue.start,
      end: sourceCue.end,
      text: sourceCue.text,
      recap,
      entities: entitiesForCue(sourceCue.text, characters),
      source: {vttCueIds: [sourceCue.id], sourceTextSha256: sha256(sourceCue.text)},
    });
  }
  return parseCueManifest({
    schemaVersion: CUE_MANIFEST_SCHEMA_VERSION,
    assetId,
    generatedAt,
    pipeline: {
      name: 'ContextCue Cue Generation Pipeline',
      modelId: generator.modelId,
      sourceFormat: 'webvtt',
      generationMode: 'bounded-per-segment',
    },
    characters: catalogNotes,
    cues,
  });
};
