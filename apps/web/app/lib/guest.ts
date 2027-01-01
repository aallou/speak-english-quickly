import type { GuestProgress, UnitStep } from '@speakloop/core';

/**
 * Mode invité (F-42) : la progression d'un visiteur est gardée dans son navigateur,
 * puis envoyée à l'API à la connexion (fusion sans perte), et effacée.
 */
const KEY = 'speakloop.guest.v1';

interface GuestStore {
  units: Record<string, { listenCount: number; stepsDone: UnitStep[] }>;
  marks: Record<string, number>;
}

function read(): GuestStore {
  if (typeof window === 'undefined') return { units: {}, marks: {} };
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as GuestStore | null;
    return { units: raw?.units ?? {}, marks: raw?.marks ?? {} };
  } catch {
    return { units: {}, marks: {} };
  }
}

function write(store: GuestStore) {
  window.localStorage.setItem(KEY, JSON.stringify(store));
}

export function guestUnit(slug: string) {
  return read().units[slug] ?? { listenCount: 0, stepsDone: [] as UnitStep[] };
}

export function addGuestListen(slug: string): number {
  const store = read();
  const u = store.units[slug] ?? { listenCount: 0, stepsDone: [] };
  u.listenCount += 1;
  store.units[slug] = u;
  write(store);
  return u.listenCount;
}

export function addGuestStep(slug: string, step: UnitStep) {
  const store = read();
  const u = store.units[slug] ?? { listenCount: 0, stepsDone: [] };
  if (!u.stepsDone.includes(step)) u.stepsDone.push(step);
  store.units[slug] = u;
  write(store);
}

export function guestMarks(): Record<string, number> {
  return read().marks;
}

export function setGuestMarks(vocabularyItemId: string, marks: number) {
  const store = read();
  store.marks[vocabularyItemId] = marks;
  write(store);
}

/** Progression à fusionner, ou null si le visiteur n'a rien fait. */
export function guestProgressToMerge(): GuestProgress | null {
  const store = read();
  const units = Object.entries(store.units).map(([slug, u]) => ({ slug, ...u }));
  const marks = Object.entries(store.marks).map(([vocabularyItemId, m]) => ({
    vocabularyItemId,
    marks: m,
  }));
  return units.length || marks.length ? { units, marks } : null;
}

export function clearGuest() {
  window.localStorage.removeItem(KEY);
}
