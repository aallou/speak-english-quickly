import { defineConfig } from 'tsup';

// Regroupe l'API et les paquets partagés (écrits en TypeScript) en un seul fichier pour la production.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node22',
  clean: true,
  splitting: false,
  noExternal: [/^@speakloop\//],
  // Prisma et le pilote PostgreSQL restent des dépendances installées (binaires et fichiers wasm).
  external: ['@prisma/client', '@prisma/adapter-pg', 'pg'],
  // Certaines dépendances CommonJS intégrées appellent require() : on le fournit dans le bundle ESM.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});
