import { describe, expect, it } from 'vitest';
import { LEVEL_CODES } from './levels';
import {
  nextPlacementLevel,
  pickPlacementQuestion,
  PLACEMENT_SKILLS,
  placementStep,
  scorePlacement,
  type PlacementAnswer,
  type PlacementQuestionLite,
} from './placement';

const bank: PlacementQuestionLite[] = LEVEL_CODES.flatMap((level) =>
  PLACEMENT_SKILLS.flatMap((skill) =>
    [1, 2, 3, 4].map((i) => ({ id: `${level}-${skill}-${i}`, level, skill })),
  ),
);

/** Simule un apprenant qui réussit tout jusqu'à `max` et échoue au-dessus. */
function simulate(max: (typeof LEVEL_CODES)[number]): PlacementAnswer[] {
  const answers: PlacementAnswer[] = [];
  const asked = new Set<string>();
  for (;;) {
    const step = placementStep(answers);
    if (step.done) return answers;
    const q = pickPlacementQuestion(bank, asked, step.level, step.skill, () => 0)!;
    asked.add(q.id);
    answers.push({
      questionId: q.id,
      level: q.level,
      skill: q.skill,
      correct: LEVEL_CODES.indexOf(q.level) <= LEVEL_CODES.indexOf(max),
    });
  }
}

describe('test de positionnement (F-05)', () => {
  it('monte après une bonne réponse, descend après une erreur, sans sortir de A2–C1', () => {
    expect(nextPlacementLevel('B1', true)).toBe('B1+');
    expect(nextPlacementLevel('B1', false)).toBe('A2');
    expect(nextPlacementLevel('A2', false)).toBe('A2');
    expect(nextPlacementLevel('C1', true)).toBe('C1');
  });

  it('commence en B1 par la grammaire, puis alterne les compétences', () => {
    expect(placementStep([])).toMatchObject({
      done: false,
      level: 'B1',
      skill: 'grammar',
      position: 1,
    });
    const a: PlacementAnswer = { questionId: 'x', level: 'B1', skill: 'grammar', correct: true };
    expect(placementStep([a])).toMatchObject({ level: 'B1+', skill: 'vocabulary', position: 2 });
  });

  it('ne repose jamais une question, et se rabat sur le niveau le plus proche', () => {
    const asked = new Set(bank.filter((q) => q.level === 'C1').map((q) => q.id));
    const q = pickPlacementQuestion(bank, asked, 'C1', 'listening', () => 0);
    expect(q?.level).toBe('B2+');
    expect(q?.skill).toBe('listening');
  });

  it('recommande le niveau réel d’un apprenant simulé', () => {
    for (const level of ['A2', 'B1', 'B2', 'C1'] as const) {
      const answers = simulate(level);
      expect(answers).toHaveLength(20);
      expect(new Set(answers.map((a) => a.questionId)).size).toBe(20);
      expect(scorePlacement(answers).level).toBe(level);
    }
  });

  it('exige au moins 3 questions à un niveau, et renvoie A2 par défaut', () => {
    const two = [1, 2].map((i) => ({
      questionId: `c${i}`,
      level: 'C1' as const,
      skill: 'grammar' as const,
      correct: true,
    }));
    expect(scorePlacement(two).level).toBe('A2');
    const score = scorePlacement([
      ...two,
      { questionId: 'b', level: 'B1', skill: 'listening', correct: false },
    ]);
    expect(score.score).toBe(67);
    expect(score.bySkill.listening).toEqual({ correct: 0, total: 1 });
  });
});
