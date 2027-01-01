/** Règles des codes de connexion envoyés par email (R-06b). */
export const LOGIN_CODE = {
  length: 6,
  ttlMs: 10 * 60_000,
  maxAttempts: 5,
  maxRequestsPerHour: 5,
} as const;

export function isLoginCodeFormat(input: string): boolean {
  return new RegExp(`^\\d{${LOGIN_CODE.length}}$`).test(input.trim());
}

/** Un email peut-il recevoir un nouveau code ? `recentRequests` = dates des demandes précédentes. */
export function canRequestLoginCode(recentRequests: readonly Date[], now: Date): boolean {
  const oneHourAgo = now.getTime() - 3_600_000;
  return (
    recentRequests.filter((d) => d.getTime() > oneHourAgo).length < LOGIN_CODE.maxRequestsPerHour
  );
}

export type LoginCodeCheck = 'ok' | 'expired' | 'used' | 'too_many_attempts';

/** Le code peut-il encore être essayé ? (la comparaison de l'empreinte se fait côté API) */
export function checkLoginCode(
  code: { expiresAt: Date; attempts: number; usedAt?: Date | null },
  now: Date,
): LoginCodeCheck {
  if (code.usedAt) return 'used';
  if (code.attempts >= LOGIN_CODE.maxAttempts) return 'too_many_attempts';
  if (code.expiresAt <= now) return 'expired';
  return 'ok';
}

export function loginCodeExpiry(now: Date): Date {
  return new Date(now.getTime() + LOGIN_CODE.ttlMs);
}
