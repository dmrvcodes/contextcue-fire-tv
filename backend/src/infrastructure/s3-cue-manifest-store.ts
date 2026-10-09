import {GetObjectCommand, S3Client, type GetObjectCommandOutput} from '@aws-sdk/client-s3';
import type {CueManifestStore, Logger} from '../application/ports.ts';
import {cueManifestKeyFor, parseCueManifest, type CueManifest} from '../domain/cue-manifest.ts';
import {CueManifestNotFoundError, CueManifestUnavailableError} from '../domain/context.errors.ts';

interface S3GetObjectClient {
  send(command: GetObjectCommand): Promise<GetObjectCommandOutput>;
}

interface CachedManifest {
  value: CueManifest;
  expiresAt: number;
}

const bodyToText = async (body: GetObjectCommandOutput['Body']) => {
  if (!body || typeof body.transformToString !== 'function') {
    throw new Error('S3 manifest object had no readable body');
  }
  return body.transformToString('utf8');
};

const isNotFound = (error: unknown) =>
  error instanceof Error &&
  (error.name === 'NoSuchKey' ||
    error.name === 'NotFound' ||
    (typeof error === 'object' &&
      error !== null &&
      '$metadata' in error &&
      (error as { $metadata?: {httpStatusCode?: number} }).$metadata?.httpStatusCode === 404));

/**
 * Hot manifests are cached only in Lambda process memory. It avoids an S3 read
 * for common titles while preserving the source-of-truth property: a cold
 * container always reloads and validates the immutable S3 artifact.
 */
export const createS3CueManifestStore = ({
  bucket,
  keyPrefix = 'manifests/',
  region,
  logger,
  cacheTtlMs = 5 * 60_000,
  s3 = new S3Client(region ? {region} : {}),
}: {
  bucket: string;
  keyPrefix?: string;
  region?: string;
  logger: Logger;
  cacheTtlMs?: number;
  s3?: S3GetObjectClient;
}): CueManifestStore => {
  if (!bucket) {
    throw new Error('CUE_MANIFEST_BUCKET is required');
  }
  const cache = new Map<string, CachedManifest>();
  const inFlight = new Map<string, Promise<CueManifest>>();

  const readUncached = async (assetId: string) => {
    const key = cueManifestKeyFor(assetId, keyPrefix);
    try {
      const object = await s3.send(new GetObjectCommand({Bucket: bucket, Key: key}));
      const manifest = parseCueManifest(JSON.parse(await bodyToText(object.Body)));
      if (manifest.assetId !== assetId) {
        throw new Error('manifest assetId does not match its S3 key');
      }
      logger.info('cue_manifest_loaded', {
        assetId,
        cueCount: manifest.cues.length,
        schemaVersion: manifest.schemaVersion,
        sourceFormat: manifest.pipeline.sourceFormat,
      });
      return manifest;
    } catch (error) {
      if (isNotFound(error)) {
        throw new CueManifestNotFoundError();
      }
      logger.error('cue_manifest_load_failed', {
        assetId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw new CueManifestUnavailableError(error);
    }
  };

  return {
    async read(assetId) {
      const existing = cache.get(assetId);
      if (existing && existing.expiresAt > Date.now()) {
        return existing.value;
      }
      const pending = inFlight.get(assetId);
      if (pending) {
        return pending;
      }
      const read = readUncached(assetId)
        .then(manifest => {
          cache.set(assetId, {value: manifest, expiresAt: Date.now() + cacheTtlMs});
          return manifest;
        })
        .finally(() => inFlight.delete(assetId));
      inFlight.set(assetId, read);
      return read;
    },
  };
};
