import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from './index';

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('client API', () => {
  it('valide la réponse de /health', async () => {
    const client = createApiClient('http://api.test/', (url) => {
      expect(url).toBe('http://api.test/health');
      return json({ status: 'ok', service: 'speakloop-api', version: '0.0.0', time: 'now' });
    });
    await expect(client.health()).resolves.toMatchObject({ status: 'ok' });
  });

  it('lève une ApiError si le serveur répond en erreur', async () => {
    const client = createApiClient('http://api.test', () => json({}, 503));
    await expect(client.levels()).rejects.toBeInstanceOf(ApiError);
  });
});
