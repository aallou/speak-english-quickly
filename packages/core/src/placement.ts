import { LEVEL_CODES, type LevelCode } from './levels';

/** Test de positionnement adaptatif (F-05), algorithme décrit dans content/placement/questions.json. */
export const PLACEMENT = {
  questionCount: 20,
  startLevel: 'B1' as LevelCode,
  passRatio: 0.7,
  minQuestionsAtLevel: 3,
  fallbackLevel: 'A2' as LevelCode,
} as const;

export const PLACEMENT_SKILLS = ['grammar', 'vocabulary', 'listening'] as const;
export type PlacementSkill = (typeof PLACEMENT_SKILLS)[number];

export interface PlacementQuestionLite {
  id: string;
  level: LevelCode;
  skill: PlacementSkill;
}

export interface PlacementAnswer {
  questionId: string;
  level: LevelCode;
  skill: PlacementSkill;
  correct: boolean;
}

/** Bonne réponse : un niveau au-dessus ; erreur : un niveau en dessous ; toujours entre A2 et C1. */
export function nextPlacementLevel(level: LevelCode, correct: boolean): LevelCode {
  const i = LEVEL_CODES.indexOf(level) + (correct ? 1 : -1);
  return LEVEL_CODES[Math.max(0, Math.min(LEVEL_CODES.length - 1, i))]!;
}

export interface PlacementStep {
  done: boolean;
  level: LevelCode;
  skill: PlacementSkill;
  /** Numéro de la prochaine question, à partir de 1. */
  position: number;
}

/** Où en est le test : terminé, ou niveau et compétence de la prochaine question. */
export function placementStep(answers: readonly PlacementAnswer[]): PlacementStep {
  const last = answers.at(-1);
  return {
    done: answers.length >= PLACEMENT.questionCount,
    level: last ? nextPlacementLevel(last.level, last.correct) : PLACEMENT.startLevel,
    skill: PLACEMENT_SKILLS[answers.length % PLACEMENT_SKILLS.length]!,
    position: answers.length + 1,
  };
}

/**
 * Choisit la prochaine question jamais posée : même niveau et même compétence si possible,
 * sinon même niveau, sinon le niveau le plus proche. `random` est injectable pour les tests.
 */
export function pickPlacementQuestion<Q extends PlacementQuestionLite>(
  bank: readonly Q[],
  askedIds: ReadonlySet<string>,
  level: LevelCode,
  skill: PlacementSkill,
  random: () => number = Math.random,
): Q | null {
  const fresh = bank.filter((q) => !askedIds.has(q.id));
  const pick = (list: Q[]) => (list.length ? list[Math.floor(random() * list.length)]! : null);
  const target = LEVEL_CODES.indexOf(level);
  const byDistance = [...new Set(fresh.map((q) => LEVEL_CODES.indexOf(q.level)))].sort(
    (a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b,
  );
  for (const li of byDistance) {
    const atLevel = fresh.filter((q) => LEVEL_CODES.indexOf(q.level) === li);
    const choice = pick(atLevel.filter((q) => q.skill === skill)) ?? pick(atLevel);
    if (choice) return choice;
  }
  return null;
}

export interface Tally {
  correct: number;
  total: number;
}

export interface PlacementScore {
  level: LevelCode;
  /** Pourcentage global de bonnes réponses (0 à 100). */
  score: number;
  byLevel: Partial<Record<LevelCode, Tally>>;
  bySkill: Record<PlacementSkill, Tally>;
}

/** Niveau conseillé : le plus haut avec au moins 70 % de bonnes réponses sur au moins 3 questions (sinon A2). */
export function scorePlacement(answers: readonly PlacementAnswer[]): PlacementScore {
  const byLevel: Partial<Record<LevelCode, Tally>> = {};
  const bySkill = Object.fromEntries(
    PLACEMENT_SKILLS.map((s) => [s, { correct: 0, total: 0 }]),
  ) as Record<PlacementSkill, Tally>;
  for (const a of answers) {
    const t = (byLevel[a.level] ??= { correct: 0, total: 0 });
    t.total++;
    bySkill[a.skill].total++;
    if (a.correct) {
      t.correct++;
      bySkill[a.skill].correct++;
    }
  }
  let level: LevelCode = PLACEMENT.fallbackLevel;
  for (const code of LEVEL_CODES) {
    const t = byLevel[code];
    if (t && t.total >= PLACEMENT.minQuestionsAtLevel && t.correct / t.total >= PLACEMENT.passRatio)
      level = code;
  }
  const correct = answers.filter((a) => a.correct).length;
  return {
    level,
    score: answers.length ? Math.round((100 * correct) / answers.length) : 0,
    byLevel,
    bySkill,
  };
}
