import { LOCALES, type Locale } from '@speakloop/i18n';
import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE } from './locale-shared';
import { PAGES } from '../_site/routes';

const FR_PUBLIC = new Set<string>(Object.values(PAGES).map((p) => p.fr));

/**
 * Langue de l'interface côté serveur : cookie (choix de l'apprenant ou de son profil),
 * sinon langue du navigateur, sinon français.
 */
export async function getLocale(): Promise<Locale> {
  // Pages publiques : leur adresse fixe la langue (/en/… en anglais, les autres en français).
  const path = (await headers()).get('x-speakloop-path') ?? '';
  if (path === '/en' || path.startsWith('/en/')) return 'en';
  if (FR_PUBLIC.has(path)) return 'fr';
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (fromCookie && (LOCALES as readonly string[]).includes(fromCookie))
    return fromCookie as Locale;
  const accept = (await headers()).get('accept-language') ?? '';
  const first = accept.split(',')[0]?.trim().slice(0, 2).toLowerCase();
  return first === 'en' ? 'en' : 'fr';
}
