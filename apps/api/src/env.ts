import { z } from 'zod';

const DEV_SECRET = 'dev-only-secret-change-me-dev-only-secret';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().default(4000),
    API_HOST: z.string().default('0.0.0.0'),
    WEB_ORIGIN: z.string().default('http://localhost:3000'),
    DATABASE_URL: z.string().default('postgresql://speakloop:speakloop@localhost:5432/speakloop'),
    /** Secret des empreintes de codes de connexion (32 caractères minimum). Obligatoire en production. */
    AUTH_SECRET: z.string().min(32).optional(),
    SMTP_HOST: z.string().default('localhost'),
    SMTP_PORT: z.coerce.number().int().default(1025),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().default('SpeakLoop <bonjour@speakloop.local>'),
    /** Suivi des erreurs (Sentry, région UE). Vide : désactivé. */
    SENTRY_DSN: z.string().url().optional(),
    /** Cookie « Secure » (HTTPS seulement). Vrai par défaut en production. */
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
  })
  .transform((e) => ({
    ...e,
    AUTH_SECRET: e.AUTH_SECRET ?? (e.NODE_ENV === 'production' ? '' : DEV_SECRET),
    COOKIE_SECURE: e.COOKIE_SECURE ?? e.NODE_ENV === 'production',
  }))
  .refine((e) => e.AUTH_SECRET.length >= 32, {
    message: 'AUTH_SECRET est obligatoire en production',
  });

export type Env = z.infer<typeof envSchema>;

/** Lit et valide les variables d'environnement au démarrage : l'API refuse de démarrer si elles sont invalides. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return envSchema.parse(source);
}
