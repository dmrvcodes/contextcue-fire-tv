import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {z} from 'zod';
import {createBedrockCueSummaryGenerator} from '../src/infrastructure/bedrock-cue-summary-generator.ts';
import {buildCueManifest, type CharacterCatalog} from '../src/pipeline/cue-manifest-builder.ts';

const catalogSchema = z
  .object({
    assetId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/),
    characters: z.record(
      z.string().min(1),
      z.object({description: z.string().trim().min(1), aliases: z.array(z.string().trim().min(1)).min(1)}).strict(),
    ),
    visibleEntitiesByCueId: z.record(z.string().min(1), z.array(z.string().trim().min(1))).optional(),
  })
  .strict();

const options = (argv: string[]) => {
  const values = new Map<string, string>();
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || !value || value.startsWith('--')) {
      throw new Error('usage: --vtt <file> --catalog <file> --out <file> [--model-id <id>]');
    }
    values.set(key.slice(2), value);
  }
  const required = (name: string) => {
    const value = values.get(name);
    if (!value) throw new Error(`missing --${name}`);
    return value;
  };
  return {
    vtt: required('vtt'),
    catalog: required('catalog'),
    out: required('out'),
    modelId: values.get('model-id') ?? process.env.CUE_GENERATION_MODEL_ID ?? process.env.MODEL_ID ?? 'amazon.nova-lite-v1:0',
  };
};

const main = async () => {
  const args = options(process.argv.slice(2));
  const [vtt, catalogJson] = await Promise.all([readFile(resolve(args.vtt), 'utf8'), readFile(resolve(args.catalog), 'utf8')]);
  const catalog = catalogSchema.parse(JSON.parse(catalogJson));
  const manifest = await buildCueManifest({
    assetId: catalog.assetId,
    vtt,
    characters: catalog.characters as CharacterCatalog,
    ...(catalog.visibleEntitiesByCueId ? {visibleEntitiesByCueId: catalog.visibleEntitiesByCueId} : {}),
    generator: createBedrockCueSummaryGenerator({modelId: args.modelId, region: process.env.AWS_REGION}),
  });
  const out = resolve(args.out);
  await mkdir(dirname(out), {recursive: true});
  await writeFile(out, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`Generated ${manifest.cues.length} bounded cues for ${manifest.assetId} with ${manifest.pipeline.modelId}.`);
};

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
