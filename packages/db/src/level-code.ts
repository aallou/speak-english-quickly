import type { LevelCode as CoreLevelCode } from '@speakloop/core';
import { LevelCode } from './generated/client';

/** Passe du code affiché (« B1+ ») à la valeur de l'énumération en base (B1_PLUS), et inversement. */
const toDb: Record<CoreLevelCode, LevelCode> = {
  A2: LevelCode.A2,
  B1: LevelCode.B1,
  'B1+': LevelCode.B1_PLUS,
  B2: LevelCode.B2,
  'B2+': LevelCode.B2_PLUS,
  C1: LevelCode.C1,
};

export function levelCodeToDb(code: CoreLevelCode): LevelCode {
  return toDb[code];
}

export function levelCodeFromDb(code: LevelCode): CoreLevelCode {
  const found = (Object.keys(toDb) as CoreLevelCode[]).find((k) => toDb[k] === code);
  if (!found) throw new Error(`Niveau inconnu : ${code}`);
  return found;
}
