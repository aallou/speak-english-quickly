import { canOpenUnitContent, type EntitlementState, type UnitRef } from './access';
import type { FeatureFlags } from './flags';
import type { LevelCode } from './levels';

/** Statut affiché d'une unité sur la page d'un niveau (F-11). */
export type UnitStatus =
  'locked_access' | 'locked_order' | 'available' | 'in_progress' | 'completed';

export interface UnitForStatus extends UnitRef {
  id: string;
  level: LevelCode;
}

export interface ProgressForStatus {
  listenCount: number;
  stepsDone: readonly string[];
  completedAt?: Date | string | null;
}

/**
 * Calcule le statut de chaque unité d'un niveau (R-03 et R-06).
 * - locked_access : ni gratuite, ni couverte par un droit en cours ;
 * - locked_order : mode imposé et l'unité précédente n'est pas terminée ;
 * - sinon available, in_progress ou completed selon la progression.
 */
export function computeUnitStatuses(
  units: readonly UnitForStatus[],
  progress: ReadonlyMap<string, ProgressForStatus>,
  entitlements: readonly EntitlementState[],
  flags: Pick<FeatureFlags, 'unitOrder' | 'freeUnitsPerLevel'>,
  now: Date,
): Map<string, UnitStatus> {
  const sorted = [...units].sort((a, b) => a.module - b.module || a.number - b.number);
  const result = new Map<string, UnitStatus>();
  let previousCompleted = true;
  for (const u of sorted) {
    const p = progress.get(u.id);
    const completed = !!p?.completedAt;
    let status: UnitStatus;
    if (completed) status = 'completed';
    else if (!canOpenUnitContent(u, entitlements, flags, now)) status = 'locked_access';
    else if (flags.unitOrder === 'sequential' && !previousCompleted) status = 'locked_order';
    else if (p && (p.listenCount > 0 || p.stepsDone.length > 0)) status = 'in_progress';
    else status = 'available';
    result.set(u.id, status);
    previousCompleted = completed;
  }
  return result;
}

/** Prochaine unité à proposer : la première en cours, sinon la première disponible. */
export function nextUnitId(statuses: ReadonlyMap<string, UnitStatus>): string | null {
  const entries = [...statuses.entries()];
  return (
    entries.find(([, s]) => s === 'in_progress')?.[0] ??
    entries.find(([, s]) => s === 'available')?.[0] ??
    null
  );
}
