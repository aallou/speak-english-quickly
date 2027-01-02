import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Les paquets partagés sont écrits en TypeScript : Next les compile directement.
  transpilePackages: [
    '@speakloop/core',
    '@speakloop/i18n',
    '@speakloop/api-client',
    '@speakloop/ui-tokens',
  ],
  reactStrictMode: true,
  // Serveur autonome (.next/standalone) pour l'image Docker de production.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
};

export default config;
