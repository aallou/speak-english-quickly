import { createDb } from '@speakloop/db';
import { buildApp } from './app';
import { loadEnv } from './env';
import { createSmtpMailer } from './lib/mailer';

const env = loadEnv();
const db = createDb(env.DATABASE_URL);
const app = await buildApp(env, { db, mailer: createSmtpMailer(env) });
app.addHook('onClose', () => db.$disconnect());

try {
  await app.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
