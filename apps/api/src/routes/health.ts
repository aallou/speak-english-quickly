import type { Health } from '@speakloop/core';
import type { FastifyPluginAsync } from 'fastify';

export const VERSION = '0.0.0';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (): Promise<Health> => ({
    status: 'ok',
    service: 'speakloop-api',
    version: VERSION,
    time: new Date().toISOString(),
  }));
};
