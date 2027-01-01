import { localDay } from '@speakloop/core';
import type { Db } from '@speakloop/db';

/** Date du jour local de l'apprenant, au format attendu par la colonne `date` (minuit UTC). */
export function dayDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/**
 * Note une étape terminée dans la journée de l'apprenant (R-07 : le streak compte les jours
 * avec au moins une étape). Appelé quand une écoute est comptée, une étape marquée,
 * une réponse orale enregistrée ou une unité terminée.
 */
export async function recordStep(db: Db, userId: string, now = new Date()) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timeZone: true } });
  const date = dayDate(localDay(now, user?.timeZone ?? 'Europe/Paris'));
  await db.dailyActivity.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, stepsDone: 1 },
    update: { stepsDone: { increment: 1 } },
  });
}
