import type { FeatureFlags } from './flags';
import type { LevelCode } from './levels';

export interface UnitRef {
  /** Numéro du module dans le niveau (1 à 12). */
  module: number;
  /** Numéro de l'unité dans le module (1 à 4, la 4 étant la révision). */
  number: number;
}

/** Rang de l'unité dans son niveau, à partir de 1 : module 1 unité 1 = 1, module 2 unité 1 = 5. */
export function unitRank(u: UnitRef, unitsPerModule = 4): number {
  return (u.module - 1) * unitsPerModule + u.number;
}

/** Les N premières unités de chaque niveau sont gratuites, pour tous, même sans compte (R-06, F-13). */
export function isFreeUnit(u: UnitRef, flags: Pick<FeatureFlags, 'freeUnitsPerLevel'>): boolean {
  return unitRank(u) <= flags.freeUnitsPerLevel;
}

export interface EntitlementState {
  levelCodes: readonly LevelCode[];
  expiresAt?: Date | null;
}

/** L'apprenant a-t-il un droit en cours sur ce niveau ? */
export function hasLevelAccess(
  entitlements: readonly EntitlementState[],
  level: LevelCode,
  now: Date,
): boolean {
  return entitlements.some(
    (e) => e.levelCodes.includes(level) && (!e.expiresAt || e.expiresAt > now),
  );
}

export function canOpenUnitContent(
  u: UnitRef & { level: LevelCode },
  entitlements: readonly EntitlementState[],
  flags: Pick<FeatureFlags, 'freeUnitsPerLevel'>,
  now: Date,
): boolean {
  return isFreeUnit(u, flags) || hasLevelAccess(entitlements, u.level, now);
}

// ─── Codes d'activation (R-05) ───────────────────────────────

/** Met un code saisi au format stocké : majuscules, sans espaces, tirets conservés (ex. spkl b1 7qx4-m9 → SPKL-B1-7QX4-M9). */
export function normalizeActivationCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

export type ActivationCheck = 'ok' | 'unknown' | 'already_used' | 'expired' | 'revoked';

export function checkActivationCode(
  code: { redeemedAt?: Date | null; expiresAt?: Date | null; revokedAt?: Date | null } | null,
  now: Date,
): ActivationCheck {
  if (!code) return 'unknown';
  if (code.revokedAt) return 'revoked';
  if (code.redeemedAt) return 'already_used';
  if (code.expiresAt && code.expiresAt <= now) return 'expired';
  return 'ok';
}

export type ActivationStatus = 'available' | 'used' | 'expired' | 'revoked';

/** État d'un code affiché dans le back-office. */
export function activationStatus(
  code: { redeemedAt: Date | null; expiresAt: Date | null; revokedAt: Date | null },
  now: Date,
): ActivationStatus {
  const check = checkActivationCode(code, now);
  if (check === 'already_used') return 'used';
  return check === 'expired' || check === 'revoked' ? check : 'available';
}

/** Date de fin du droit accordé par une offre (null = sans limite). */
export function entitlementExpiry(
  grantedAt: Date,
  durationDays: number | null | undefined,
): Date | null {
  if (!durationDays) return null;
  return new Date(grantedAt.getTime() + durationDays * 86_400_000);
}
