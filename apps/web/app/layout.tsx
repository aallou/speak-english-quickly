import type { Metadata } from 'next';
import { cssVariables } from '@speakloop/ui-tokens';
import type { ReactNode } from 'react';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './globals.css';
import { LocaleProvider } from './lib/locale';
import { getLocale } from './lib/locale-server';
import { SITE_URL } from './_site/routes';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'SpeakLoop', template: '%s · SpeakLoop' },
  description: 'Parlez anglais, pas seulement le comprendre.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <head>
        <style>{`:root{${cssVariables()}}`}</style>
      </head>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
