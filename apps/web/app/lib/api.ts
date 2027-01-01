import { ApiError, createApiClient } from '@speakloop/api-client';
import { t, type Locale, type MessageKey } from '@speakloop/i18n';

/** Client de l'API côté navigateur : envoie le cookie de session. */
export const browserApi = createApiClient(
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  {
    credentials: 'include',
  },
);

/** Message lisible pour une erreur de l'API. */
export function errorMessage(err: unknown, locale: Locale): string {
  if (err instanceof ApiError && err.code) {
    const key = `error.${err.code}` as MessageKey;
    let msg: string;
    try {
      msg = t(locale, key);
    } catch {
      msg = t(locale, 'error.generic');
    }
    if (err.code === 'invalid_code' && err.attemptsLeft !== undefined) {
      msg += ' ' + t(locale, 'error.attemptsLeft', { count: err.attemptsLeft });
    }
    return msg;
  }
  return t(locale, 'error.generic');
}
