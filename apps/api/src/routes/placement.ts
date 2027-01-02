import {
  PLACEMENT,
  pickPlacementQuestion,
  placementAnswerBodySchema,
  placementStep,
  scorePlacement,
  type PlacementAnswer,
  type PlacementQuestionPublic,
  type PlacementResultPublic,
  type PlacementState,
} from '@speakloop/core';
import {
  levelCodeFromDb,
  levelCodeToDb,
  type Db,
  type PlacementQuestion,
  type Prisma,
} from '@speakloop/db';
import type { Storage } from '@speakloop/storage';
import type { FastifyPluginAsync } from 'fastify';
import { parseBody, sendError } from '../lib/errors';
import { requireUser } from '../plugins/auth';

type StoredAnswer = PlacementAnswer & { choice: number };

export async function toPublicQuestion(
  q: PlacementQuestion,
  accent: 'us' | 'uk',
  storage: Storage | undefined,
): Promise<PlacementQuestionPublic> {
  // Audio Kokoro dans l'accent de l'apprenant ; sans audio généré, le navigateur lit la transcription.
  const key = q.skill === 'listening' ? (accent === 'uk' ? q.audioKeyUk : q.audioKeyUs) : null;
  const audioUrl = key && storage ? await storage.signedGetUrl(key) : null;
  return {
    id: q.id,
    skill: q.skill,
    prompt: q.prompt,
    choices: q.choices,
    audioUrl,
    speakText: q.skill === 'listening' && !audioUrl ? q.transcript : null,
  };
}

function toPublicResult(r: {
  level: Parameters<typeof levelCodeFromDb>[0];
  score: number;
  details: Prisma.JsonValue;
  takenAt: Date;
}): PlacementResultPublic {
  const bySkill = ((r.details as { bySkill?: PlacementResultPublic['bySkill'] } | null)?.bySkill ??
    {}) as PlacementResultPublic['bySkill'];
  return {
    level: levelCodeFromDb(r.level),
    score: r.score,
    bySkill,
    takenAt: r.takenAt.toISOString(),
  };
}

/** Test de positionnement adaptatif (F-05) : règles dans packages/core/src/placement.ts. */
export const placementRoutes: FastifyPluginAsync<{ db: Db; storage?: Storage }> = async (
  app,
  { db, storage },
) => {
  const loadBank = async () => {
    const rows = await db.placementQuestion.findMany({ where: { active: true } });
    return rows.map((q) => ({ ...q, level: levelCodeFromDb(q.level) }));
  };

  async function stateOf(attemptId: string): Promise<PlacementState> {
    const attempt = await db.placementAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: { user: { select: { preferredAccent: true } } },
    });
    const answers = attempt.answers as unknown as StoredAnswer[];
    const question = attempt.currentQuestionId
      ? await db.placementQuestion.findUnique({ where: { id: attempt.currentQuestionId } })
      : null;
    const result = attempt.finishedAt
      ? await db.placementResult.findFirst({
          where: { userId: attempt.userId },
          orderBy: { takenAt: 'desc' },
        })
      : null;
    return {
      attemptId: attempt.id,
      done: !!attempt.finishedAt,
      position: Math.min(answers.length + 1, PLACEMENT.questionCount),
      total: PLACEMENT.questionCount,
      question: question
        ? await toPublicQuestion(question, attempt.user.preferredAccent ?? 'us', storage)
        : null,
      result: result ? toPublicResult(result) : null,
    };
  }

  const currentAttempt = (userId: string) =>
    db.placementAttempt.findFirst({
      where: { userId, finishedAt: null, abandonedAt: null },
      orderBy: { startedAt: 'desc' },
    });

  /** Démarre (ou redémarre) un test : une tentative en cours est abandonnée. */
  app.post('/placement/start', { preHandler: requireUser }, async (req) => {
    const userId = req.user!.id;
    await db.placementAttempt.updateMany({
      where: { userId, finishedAt: null, abandonedAt: null },
      data: { abandonedAt: new Date() },
    });
    const step = placementStep([]);
    const first = pickPlacementQuestion(await loadBank(), new Set(), step.level, step.skill);
    const attempt = await db.placementAttempt.create({
      data: { userId, currentQuestionId: first?.id ?? null },
    });
    return stateOf(attempt.id);
  });

  app.get('/placement/current', { preHandler: requireUser }, async (req, reply) => {
    const attempt = await currentAttempt(req.user!.id);
    if (!attempt) return sendError(reply, 404, 'not_found', 'Aucun test en cours');
    return stateOf(attempt.id);
  });

  app.post('/placement/answer', { preHandler: requireUser }, async (req, reply) => {
    const body = parseBody(placementAnswerBodySchema, req.body, reply);
    if (!body) return;
    const user = req.user!;
    const attempt = await currentAttempt(user.id);
    if (!attempt) return sendError(reply, 404, 'not_found', 'Aucun test en cours');
    if (attempt.currentQuestionId !== body.questionId) {
      return sendError(
        reply,
        400,
        'invalid_body',
        'Cette question n’est plus la question en cours',
      );
    }
    const question = await db.placementQuestion.findUniqueOrThrow({
      where: { id: body.questionId },
    });
    if (body.choice >= question.choices.length)
      return sendError(reply, 400, 'invalid_body', 'Choix inconnu');

    const answers = [...(attempt.answers as unknown as StoredAnswer[])];
    answers.push({
      questionId: question.id,
      level: levelCodeFromDb(question.level),
      skill: question.skill,
      choice: body.choice,
      correct: body.choice === question.answer,
    });

    const step = placementStep(answers);
    const next = step.done
      ? null
      : pickPlacementQuestion(
          await loadBank(),
          new Set(answers.map((a) => a.questionId)),
          step.level,
          step.skill,
        );

    if (!next) {
      // Fin du test (20 questions, ou banque épuisée) : niveau conseillé enregistré sur le profil.
      const score = scorePlacement(answers);
      await db.$transaction([
        db.placementAttempt.update({
          where: { id: attempt.id },
          data: {
            answers: answers as unknown as Prisma.InputJsonValue,
            currentQuestionId: null,
            finishedAt: new Date(),
          },
        }),
        db.placementResult.create({
          data: {
            userId: user.id,
            level: levelCodeToDb(score.level),
            score: score.score,
            details: {
              bySkill: score.bySkill,
              byLevel: score.byLevel,
            } as unknown as Prisma.InputJsonValue,
          },
        }),
        db.user.update({
          where: { id: user.id },
          data: { placementLevel: levelCodeToDb(score.level) },
        }),
      ]);
    } else {
      await db.placementAttempt.update({
        where: { id: attempt.id },
        data: { answers: answers as unknown as Prisma.InputJsonValue, currentQuestionId: next.id },
      });
    }
    return stateOf(attempt.id);
  });

  app.get('/placement/result', { preHandler: requireUser }, async (req, reply) => {
    const result = await db.placementResult.findFirst({
      where: { userId: req.user!.id },
      orderBy: { takenAt: 'desc' },
    });
    if (!result) return sendError(reply, 404, 'not_found', 'Aucun test terminé');
    return toPublicResult(result);
  });
};
