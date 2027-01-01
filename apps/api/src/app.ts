import cors from '@fastify/cors';
import Fastify from 'fastify';
import type { Env } from './env';
import { healthRoutes } from './routes/health';
import { v1Routes } from './routes/levels';

/** Construit l'application sans l'écouter : utilisé par le serveur et par les tests. */
export async function buildApp(env: Pick<Env, 'WEB_ORIGIN' | 'NODE_ENV'>) {
  const app = Fastify({ logger: env.NODE_ENV !== 'test' });
  await app.register(cors, { origin: env.WEB_ORIGIN.split(',') });
  await app.register(healthRoutes);
  await app.register(v1Routes, { prefix: '/v1' });
  return app;
}
