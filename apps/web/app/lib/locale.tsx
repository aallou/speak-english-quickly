'use client';

import type { Locale } from '@speakloop/i18n';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { LOCALE_COOKIE } from './locale-shared';

const LocaleContext = createContext<Locale>('fr');

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Langue de l'interface (FR ou EN), choisie côté serveur et transmise aux composants. */
export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Retient la langue (cookie d'un an) et recharge la page dans cette langue. */
export function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

export function useSetLocale() {
  const router = useRouter();
  return useCallback(
    (locale: Locale) => {
      rememberLocale(locale);
      router.refresh();
    },
    [router],
  );
}
