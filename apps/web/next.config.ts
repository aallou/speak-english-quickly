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
};

export default config;
