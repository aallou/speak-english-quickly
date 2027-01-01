import { healthSchema, levelSummarySchema } from '@speakloop/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';

describe('API', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp({ NODE_ENV: 'test', WEB_ORIGIN: 'http://localhost:3000' });
  });
  afterAll(() => app.close());

  it('GET /health répond ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(healthSchema.parse(res.json()).status).toBe('ok');
  });

  it('GET /v1/levels renvoie les 6 demi-niveaux', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/levels' });
    const levels = levelSummarySchema.array().parse(res.json());
    expect(levels).toHaveLength(6);
  });

  it('autorise le site web en CORS', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://localhost:3000' },
    });
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('autorise PUT, PATCH et DELETE en CORS, avec le cookie de session', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/v1/me',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-method': 'PATCH',
      },
    });
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
    expect(res.headers['access-control-allow-methods']).toContain('PUT');
    expect(res.headers['access-control-allow-methods']).toContain('DELETE');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
