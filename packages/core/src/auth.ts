import { z } from 'zod';
import { accentSchema } from './accent';
import { levelCodeSchema } from './levels';
import { LOGIN_CODE } from './login-code';

/** Contrats de l'API de connexion et du profil, partagés par l'API, le web et le mobile. */

export const SESSION_TTL_DAYS = 30;
export const SESSION_COOKIE = 'sl_session';
export const LOCALES = ['fr', 'en'] as const;
export const localeSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof localeSchema>;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const requestCodeBodySchema = z.object({
  email: emailSchema,
  locale: localeSchema.optional(),
});
export type RequestCodeBody = z.infer<typeof requestCodeBodySchema>;

export const verifyCodeBodySchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${LOGIN_CODE.length}}$`)),
  /** Le web reçoit un cookie ; le mobile reçoit le jeton dans la réponse. */
  client: z.enum(['web', 'mobile']).default('web'),
  locale: localeSchema.optional(),
});
export type VerifyCodeBody = z.input<typeof verifyCodeBodySchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  locale: localeSchema,
  preferredAccent: accentSchema.nullable(),
  placementLevel: levelCodeSchema.nullable(),
  timeZone: z.string(),
  dailyGoalMin: z.number().int(),
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const verifyCodeResponseSchema = z.object({
  user: userSchema,
  /** true à la première connexion : le site propose alors le choix de l'accent. */
  isNew: z.boolean(),
  token: z.string().optional(),
});
export type VerifyCodeResponse = z.infer<typeof verifyCodeResponseSchema>;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const updateMeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(60).nullable(),
    locale: localeSchema,
    preferredAccent: accentSchema,
    /** Fuseau horaire IANA (ex. Europe/Paris), envoyé par l'appareil. */
    timeZone: z.string().refine(isValidTimeZone, 'Fuseau horaire inconnu'),
    dailyGoalMin: z.number().int().min(5).max(120),
  })
  .partial();
export type UpdateMeBody = z.infer<typeof updateMeBodySchema>;

/** Codes d'erreur renvoyés par l'API : { error: { code, message } }. */
export const API_ERROR_CODES = [
  'invalid_body',
  'invalid_code',
  'code_expired',
  'too_many_attempts',
  'too_many_requests',
  'unauthorized',
  'not_found',
  'unit_locked',
  'unit_incomplete',
  'activation_unknown',
  'activation_used',
  'activation_expired',
  'activation_revoked',
  'forbidden',
  'account_blocked',
  'unit_not_publishable',
  'conflict',
  'internal',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    attemptsLeft: z.number().optional(),
    /** Détail des problèmes de validation (back-office). */
    issues: z.array(z.string()).optional(),
  }),
});
