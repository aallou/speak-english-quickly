/** Jour local (AAAA-MM-JJ) d'un instant, dans le fuseau horaire de l'apprenant (R-07). */
export function localDay(instant: Date, timeZone: string): string {
  // en-CA formate les dates en AAAA-MM-JJ.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

function previousDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Série de jours consécutifs avec au moins une étape terminée (R-07).
 * Si rien n'a encore été fait aujourd'hui, la série d'hier reste valable jusqu'à minuit.
 */
export function computeStreak(activeDays: Iterable<string>, today: string): number {
  const days = new Set(activeDays);
  let cursor = days.has(today) ? today : previousDay(today);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = previousDay(cursor);
  }
  return streak;
}

/** Objectif quotidien atteint ? (F-41) */
export function isDailyGoalMet(minutesToday: number, dailyGoalMin: number): boolean {
  return minutesToday >= dailyGoalMin;
}
