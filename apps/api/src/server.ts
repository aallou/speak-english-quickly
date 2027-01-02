import { createDb } from '@speakloop/db';
import { createStorage, storageConfigFromEnv } from '@speakloop/storage';
import { buildApp } from './app';
import { loadEnv } from './env';
import { createSmtpMailer } from './lib/mailer';

const env = loadEnv();
// Suivi des erreurs : seulement si SENTRY_DSN est défini (aucun appel sinon).
const sentry = env.SENTRY_DSN ? await import('@sentry/node') : undefined;
sentry?.init({ dsn: env.SENTRY_DSN, environment: env.NODE_ENV });
const db = createDb(env.DATABASE_URL);
const storageConfig = storageConfigFromEnv();
if (!storageConfig)
  console.warn('Stockage non configuré (S3_*) : les audios ne seront pas servis.');
const app = await buildApp(env, {
  db,
  mailer: createSmtpMailer(env),
  storage: storageConfig ? createStorage(storageConfig) : undefined,
});
app.addHook('onClose', () => db.$disconnect());
if (sentry) sentry.setupFastifyErrorHandler(app);

try {
  await app.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
