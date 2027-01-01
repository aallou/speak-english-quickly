import { z } from 'zod';
import { accentSchema } from './accent';
import { unitStepSchema } from './steps';

/** Paramètres activables (cahier des besoins, §6.1). */
export const featureFlagsSchema = z.object({
  unitOrder: z.enum(['free', 'sequential']),
  listensToUnlockText: z.number().int().min(0),
  /** Étapes à faire pour pouvoir terminer une unité (R-02). `listen` = le nombre d'écoutes requis est atteint. */
  unitCompletionRequires: z.array(unitStepSchema),
  freeUnitsPerLevel: z.number().int().min(0),
  accessMode: z.enum(['codes', 'codes+subscription']),
  vocabValidation: z.enum(['self', 'auto']),
  aiPractice: z.boolean(),
  defaultAccent: accentSchema,
});
export type FeatureFlags = z.infer<typeof featureFlagsSchema>;
export type FlagKey = keyof FeatureFlags;

export const DEFAULT_FLAGS: FeatureFlags = {
  unitOrder: 'sequential',
  listensToUnlockText: 3,
  unitCompletionRequires: ['listen', 'speak'],
  freeUnitsPerLevel: 1,
  accessMode: 'codes',
  vocabValidation: 'self',
  aiPractice: false,
  defaultAccent: 'us',
};

/** Une ligne de la table feature_flags, telle que l'API la lit. */
export interface FlagRow {
  key: string;
  scope: 'global' | 'level';
  /** Code du niveau quand scope = level. */
  scopeId?: string | null;
  value: unknown;
}

/**
 * Calcule les paramètres en vigueur : valeurs par défaut, puis valeurs globales, puis valeurs du niveau
 * (« un paramètre défini sur un niveau prend le pas sur la valeur globale », §6.1).
 * Une valeur invalide ou une clé inconnue est ignorée : l'application garde la valeur précédente.
 */
export function resolveFlags(rows: readonly FlagRow[], levelCode?: string): FeatureFlags {
  const result: Record<string, unknown> = { ...DEFAULT_FLAGS };
  const apply = (row: FlagRow) => {
    const field = featureFlagsSchema.shape[row.key as FlagKey];
    if (!field) return;
    const parsed = field.safeParse(row.value);
    if (parsed.success) result[row.key] = parsed.data;
  };
  rows.filter((r) => r.scope === 'global').forEach(apply);
  if (levelCode) rows.filter((r) => r.scope === 'level' && r.scopeId === levelCode).forEach(apply);
  return result as FeatureFlags;
}
