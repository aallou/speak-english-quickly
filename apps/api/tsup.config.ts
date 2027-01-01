import { defineConfig } from 'tsup';

// Regroupe l'API et les paquets partagés (écrits en TypeScript) en un seul fichier pour la production.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node22',
  clean: true,
  splitting: false,
  noExternal: [/^@speakloop\//],
});
