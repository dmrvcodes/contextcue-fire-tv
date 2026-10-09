import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parseCueManifest} from '../src/domain/cue-manifest.ts';
import {parseWebVtt} from '../src/pipeline/webvtt.ts';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const requiredOption = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  if (!value || value.startsWith('--')) {
    throw new Error(`missing --${name}`);
  }
  return value;
};

const main = async () => {
  const [manifestJson, vtt] = await Promise.all([
    readFile(resolve(requiredOption('manifest')), 'utf8'),
    readFile(resolve(requiredOption('vtt')), 'utf8'),
  ]);
  const manifest = parseCueManifest(JSON.parse(manifestJson));
  const sourceById = new Map(parseWebVtt(vtt).map(cue => [cue.id, cue]));
  if (manifest.cues.length !== sourceById.size) {
    throw new Error('manifest cue count does not match the source WebVTT');
  }
  manifest.cues.forEach(cue => {
    if (cue.source.vttCueIds.length !== 1) {
      throw new Error(`cue ${cue.id} must be sourced from exactly one VTT segment`);
    }
    const source = sourceById.get(cue.source.vttCueIds[0]);
    if (!source || cue.id !== source.id || cue.start !== source.start || cue.end !== source.end || cue.text !== source.text) {
      throw new Error(`cue ${cue.id} does not match its WebVTT evidence`);
    }
    if (cue.source.sourceTextSha256 !== sha256(source.text)) {
      throw new Error(`cue ${cue.id} has an invalid source text hash`);
    }
  });
  console.log(`Verified ${manifest.cues.length} bounded cues for ${manifest.assetId}.`);
};

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
