import { z } from 'zod';
import { levelCodeSchema } from './levels';
import { PLACEMENT, PLACEMENT_SKILLS } from './placement';

/** Contrats de l'API du test de positionnement (F-05). La bonne réponse n'est jamais envoyée. */

export const placementSkillSchema = z.enum(PLACEMENT_SKILLS);

export const placementQuestionPublicSchema = z.object({
  id: z.string(),
  skill: placementSkillSchema,
  prompt: z.string(),
  choices: z.array(z.string()),
  /** Questions d'écoute : URL signée de l'audio, quand il existe. */
  audioUrl: z.string().nullable(),
  /**
   * Questions d'écoute dont l'audio n'est pas encore généré : texte à faire lire par la synthèse
   * vocale du navigateur (solution provisoire, jamais affiché à l'écran).
   */
  speakText: z.string().nullable(),
});
export type PlacementQuestionPublic = z.infer<typeof placementQuestionPublicSchema>;

const tally = z.object({ correct: z.number().int(), total: z.number().int() });

export const placementResultSchema = z.object({
  level: levelCodeSchema,
  score: z.number().int(),
  bySkill: z.record(placementSkillSchema, tally),
  takenAt: z.string(),
});
export type PlacementResultPublic = z.infer<typeof placementResultSchema>;

export const placementStateSchema = z.object({
  attemptId: z.string(),
  done: z.boolean(),
  /** Numéro de la question affichée, à partir de 1. */
  position: z.number().int(),
  total: z.literal(PLACEMENT.questionCount),
  question: placementQuestionPublicSchema.nullable(),
  result: placementResultSchema.nullable(),
});
export type PlacementState = z.infer<typeof placementStateSchema>;

export const placementAnswerBodySchema = z.object({
  questionId: z.string(),
  choice: z.number().int().min(0),
});
export type PlacementAnswerBody = z.infer<typeof placementAnswerBodySchema>;
