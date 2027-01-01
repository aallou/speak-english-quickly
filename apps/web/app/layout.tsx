import type { Metadata } from 'next';
import { cssVariables } from '@speakloop/ui-tokens';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'SpeakLoop',
  description: 'Parlez anglais, pas seulement le comprendre.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <style>{`:root{${cssVariables()}}`}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
