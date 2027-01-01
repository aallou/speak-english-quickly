import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Stockage objet compatible S3 : MinIO en local, Object Storage de Scaleway en production.
 * Les fichiers ne sont jamais publics : le navigateur reçoit des URL signées de courte durée.
 */
export interface StorageConfig {
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  /** Région S3 (Scaleway : fr-par). MinIO accepte n'importe quelle valeur. */
  region?: string;
  /**
   * Adresse publique du stockage, si elle diffère de `endpoint` (par exemple quand l'API
   * parle à MinIO par un nom de réseau Docker). Les URL signées sont faites avec elle.
   */
  publicEndpoint?: string;
}

export interface Storage {
  bucket: string;
  ensureBucket(): Promise<void>;
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /** URL de lecture signée, valable `ttlSeconds` (1 heure par défaut). */
  signedGetUrl(key: string, ttlSeconds?: number): Promise<string>;
}

export const SIGNED_URL_TTL_SECONDS = 3600;

function client(endpoint: string, c: StorageConfig) {
  return new S3Client({
    endpoint,
    region: c.region ?? 'fr-par',
    forcePathStyle: true,
    credentials: { accessKeyId: c.accessKey, secretAccessKey: c.secretKey },
  });
}

export function createStorage(config: StorageConfig): Storage {
  const s3 = client(config.endpoint, config);
  const signer = config.publicEndpoint ? client(config.publicEndpoint, config) : s3;
  const Bucket = config.bucket;
  return {
    bucket: Bucket,
    async ensureBucket() {
      try {
        await s3.send(new HeadBucketCommand({ Bucket }));
      } catch {
        await s3.send(new CreateBucketCommand({ Bucket }));
      }
    },
    async put(key, body, contentType) {
      await s3.send(
        new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    async exists(key) {
      try {
        await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
        return true;
      } catch {
        return false;
      }
    },
    signedGetUrl(key, ttlSeconds = SIGNED_URL_TTL_SECONDS) {
      return getSignedUrl(signer, new GetObjectCommand({ Bucket, Key: key }), {
        expiresIn: ttlSeconds,
      });
    },
  };
}

/** Lit la configuration depuis les variables S3_* ; `null` si le stockage n'est pas configuré. */
export function storageConfigFromEnv(env: NodeJS.ProcessEnv = process.env): StorageConfig | null {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY } = env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY || !S3_SECRET_KEY) return null;
  return {
    endpoint: S3_ENDPOINT,
    bucket: S3_BUCKET,
    accessKey: S3_ACCESS_KEY,
    secretKey: S3_SECRET_KEY,
    region: env.S3_REGION,
    publicEndpoint: env.S3_PUBLIC_ENDPOINT,
  };
}

export const AUDIO_CONTENT_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
};
