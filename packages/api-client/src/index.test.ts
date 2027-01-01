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

  it('remonte le code d’erreur de l’API et les essais restants', async () => {
    const client = createApiClient('http://api.test', () =>
      json({ error: { code: 'invalid_code', message: 'Code incorrect', attemptsLeft: 3 } }, 400),
    );
    await expect(client.verifyCode({ email: 'a@b.fr', code: '000000' })).rejects.toMatchObject({
      status: 400,
      code: 'invalid_code',
      attemptsLeft: 3,
    });
  });

  it('envoie le cookie (web) ou le jeton (mobile)', async () => {
    const seen: RequestInit[] = [];
    const fetchSpy = (_url: string, init?: RequestInit) => {
      seen.push(init ?? {});
      return json({ ok: true });
    };
    await createApiClient('http://api.test', { fetch: fetchSpy, credentials: 'include' }).logout();
    await createApiClient('http://api.test', { fetch: fetchSpy, getToken: () => 'abc' }).logout();
    expect(seen[0]!.credentials).toBe('include');
    expect((seen[1]!.headers as Record<string, string>).authorization).toBe('Bearer abc');
  });
});
