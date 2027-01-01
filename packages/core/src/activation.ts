import { z } from 'zod';
import type { LevelCode } from './levels';
import { LEVEL_CODES, levelCodeSchema } from './levels';

/**
 * Caractères des codes d'activation : chiffres et majuscules sans les confusions
 * 0/O, 1/I/L, 5/S, 2/Z, 8/B (25 caractères). 8 caractères tirés au hasard ≈ 37 bits :
 * avec la limite de 10 essais par 10 minutes, deviner un code est hors de portée.
 */
export const ACTIVATION_ALPHABET = '34679ACDEFGHJKMNPQRTUVWXY';
export const ACTIVATION_RANDOM_LENGTH = 8;

/** Étiquette lisible du code : le niveau si l'offre n'en couvre qu'un (B1+ → B1P), sinon ALL ou MIX. */
export function activationTag(levels: readonly LevelCode[]): string {
  if (levels.length === 1) return levels[0]!.replace('+', 'P');
  return levels.length === LEVEL_CODES.length ? 'ALL' : 'MIX';
}

/**
 * Forme un code à partir d'octets aléatoires (fournis par l'appelant, pour rester
 * indépendant de la plateforme) : SPKL-B1-XXXX-XXXX.
 */
export function formatActivationCode(
  levels: readonly LevelCode[],
  randomBytes: Uint8Array,
): string {
  if (randomBytes.length < ACTIVATION_RANDOM_LENGTH) throw new Error('randomBytes trop court');
  const n = ACTIVATION_ALPHABET.length;
  // Modulo 25 sur un octet : un léger biais (6 valeurs sur 256), négligeable ici.
  let chars = '';
  for (let i = 0; i < ACTIVATION_RANDOM_LENGTH; i++)
    chars += ACTIVATION_ALPHABET[randomBytes[i]! % n];
  return `SPKL-${activationTag(levels)}-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

// ─── Contrats d'API ─────────────────────────────────────────

export const redeemBodySchema = z.object({
  code: z.string().trim().min(6, 'Code trop court').max(40, 'Code trop long'),
});
export type RedeemBody = z.infer<typeof redeemBodySchema>;

export const entitlementSchema = z.object({
  id: z.string(),
  offerName: z.string(),
  levels: z.array(levelCodeSchema),
  grantedAt: z.string(),
  expiresAt: z.string().nullable(),
  active: z.boolean(),
});
export type EntitlementInfo = z.infer<typeof entitlementSchema>;

export const redeemResponseSchema = z.object({ entitlement: entitlementSchema });
export const entitlementsResponseSchema = z.object({ entitlements: z.array(entitlementSchema) });
