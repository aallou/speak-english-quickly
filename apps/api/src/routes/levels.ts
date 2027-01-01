import { DEFAULT_FLAGS, listLevels, type FeatureFlags, type LevelSummary } from '@speakloop/core';
import type { FastifyPluginAsync } from 'fastify';

/**
 * Routes publiques sans base. `/levels` n'est servi ici que sans base de données (tests) :
 * avec une base, le catalogue (routes/catalog.ts) le remplace.
 */
export const v1Routes: FastifyPluginAsync<{ withStaticLevels?: boolean }> = async (app, opts) => {
  if (opts.withStaticLevels) app.get('/levels', async (): Promise<LevelSummary[]> => listLevels());
  app.get('/config', async (): Promise<FeatureFlags> => DEFAULT_FLAGS);
};
