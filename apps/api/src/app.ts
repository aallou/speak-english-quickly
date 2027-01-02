import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import type { Db } from '@speakloop/db';
import type { Storage } from '@speakloop/storage';
import Fastify from 'fastify';
import type { Env } from './env';
import type { Mailer } from './lib/mailer';
import { authPlugin } from './plugins/auth';
import { authRoutes } from './routes/auth';
import { catalogRoutes } from './routes/catalog';
import { activationRoutes } from './routes/activation';
import { adminContentRoutes } from './routes/admin/content';
import { adminOpsRoutes } from './routes/admin/ops';
import { dashboardRoutes } from './routes/dashboard';
import { healthRoutes } from './routes/health';
import { v1Routes } from './routes/levels';
import { meRoutes } from './routes/me';
import { placementRoutes } from './routes/placement';
import { unitRoutes } from './routes/units';

export interface AppDeps {
  db: Db;
  mailer: Mailer;
  /** Stockage des audios ; sans lui, les audios sont annoncés « pas encore générés ». */
  storage?: Storage;
}

type AppEnv = Pick<Env, 'WEB_ORIGIN' | 'NODE_ENV'> &
  Partial<Pick<Env, 'AUTH_SECRET' | 'COOKIE_SECURE'>>;

/**
 * Construit l'application sans l'écouter : utilisé par le serveur et par les tests.
 * Sans base de données (`deps` absent), seules les routes publiques sans données sont servies.
 */
export async function buildApp(env: AppEnv, deps?: AppDeps) {
  const app = Fastify({ logger: env.NODE_ENV !== 'test', trustProxy: true });
  await app.register(cors, {
    origin: env.WEB_ORIGIN.split(','),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(healthRoutes);
  await app.register(v1Routes, { prefix: '/v1', withStaticLevels: !deps });
  if (deps) {
    const authEnv = {
      AUTH_SECRET: env.AUTH_SECRET ?? '',
      COOKIE_SECURE: env.COOKIE_SECURE ?? false,
    };
    if (authEnv.AUTH_SECRET.length < 32) throw new Error('AUTH_SECRET manquant');
    await app.register(
      async (scope) => {
        await scope.register(authPlugin, { db: deps.db });
        await scope.register(authRoutes, { db: deps.db, mailer: deps.mailer, env: authEnv });
        await scope.register(meRoutes, { db: deps.db, env: authEnv });
        await scope.register(placementRoutes, { db: deps.db, storage: deps.storage });
        await scope.register(catalogRoutes, { db: deps.db });
        await scope.register(unitRoutes, { db: deps.db, storage: deps.storage });
        await scope.register(dashboardRoutes, { db: deps.db });
        await scope.register(activationRoutes, { db: deps.db });
        await scope.register(adminContentRoutes, { db: deps.db, storage: deps.storage });
        await scope.register(adminOpsRoutes, { db: deps.db });
      },
      { prefix: '/v1' },
    );
  }
  return app;
}
