import { z } from 'zod';
import { accentSchema } from './accent';

/** Paramètres activables (cahier des besoins, §6.1). */
export const featureFlagsSchema = z.object({
  unitOrder: z.enum(['free', 'sequential']),
  listensToUnlockText: z.number().int().min(0),
  freeUnitsPerLevel: z.number().int().min(0),
  accessMode: z.enum(['codes', 'codes+subscription']),
  vocabValidation: z.enum(['self', 'auto']),
  aiPractice: z.boolean(),
  defaultAccent: accentSchema,
});
export type FeatureFlags = z.infer<typeof featureFlagsSchema>;

export const DEFAULT_FLAGS: FeatureFlags = {
  unitOrder: 'sequential',
  listensToUnlockText: 3,
  freeUnitsPerLevel: 1,
  accessMode: 'codes',
  vocabValidation: 'self',
  aiPractice: false,
  defaultAccent: 'us',
};
