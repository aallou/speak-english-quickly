import { DEFAULT_FLAGS, listLevels, type FeatureFlags, type LevelSummary } from '@speakloop/core';
import type { FastifyPluginAsync } from 'fastify';

/** Premières routes versionnées. Les données viendront de PostgreSQL à l'étape 5. */
export const v1Routes: FastifyPluginAsync = async (app) => {
  app.get('/levels', async (): Promise<LevelSummary[]> => listLevels());
  app.get('/config', async (): Promise<FeatureFlags> => DEFAULT_FLAGS);
};
