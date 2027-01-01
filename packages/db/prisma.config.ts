import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma ne lit pas le .env tout seul : on charge celui de la racine du dépôt s'il existe.
if (!process.env.DATABASE_URL && existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Valeur par défaut = base locale de infra/docker-compose.yml (permet `prisma generate` sans .env).
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://speakloop:speakloop@localhost:5432/speakloop',
  },
});
