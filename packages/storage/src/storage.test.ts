import { describe, expect, it } from 'vitest';
import { createStorage, storageConfigFromEnv } from './index';

describe('configuration', () => {
  it('renvoie null sans variables S3', () => {
    expect(storageConfigFromEnv({})).toBeNull();
  });
});

const config = storageConfigFromEnv();

// Test d'intégration : ne tourne qu'avec un MinIO (pnpm infra:up en local, service en CI).
describe.skipIf(!config)('stockage S3 (MinIO)', () => {
  it('envoie un fichier et le relit par une URL signée', async () => {
    const storage = createStorage({ ...config!, bucket: `${config!.bucket}-test` });
    await storage.ensureBucket();
    const key = `tests/${Date.now()}.txt`;
    await storage.put(key, new TextEncoder().encode('bonjour'), 'text/plain');
    expect(await storage.exists(key)).toBe(true);
    const url = await storage.signedGetUrl(key, 60);
    expect(url).toContain('X-Amz-Signature');
    const res = await fetch(url);
    expect(await res.text()).toBe('bonjour');
    const unsigned = await fetch(url.split('?')[0]!);
    expect(unsigned.status).toBe(403);
  });
});
