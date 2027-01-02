import type { Locale } from '@speakloop/i18n';
import type { ReactNode } from 'react';
import type { PageId } from './routes';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

/** Gabarit des pages publiques : en-tête, contenu, pied de page, dans la langue de la page. */
export function SitePage({
  locale,
  page,
  children,
}: {
  locale: Locale;
  page: PageId;
  children: ReactNode;
}) {
  return (
    <div lang={locale}>
      <SiteHeader locale={locale} page={page} />
      {children}
      <SiteFooter locale={locale} />
    </div>
  );
}
