import { levelCodeFromDb, type User as DbUser } from '@speakloop/db';
import type { User } from '@speakloop/core';

/** Forme publique d'un utilisateur (jamais de champ interne comme le rôle). */
export function toPublicUser(u: DbUser): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    locale: u.locale === 'en' ? 'en' : 'fr',
    preferredAccent: u.preferredAccent,
    placementLevel: u.placementLevel ? levelCodeFromDb(u.placementLevel) : null,
    timeZone: u.timeZone,
    dailyGoalMin: u.dailyGoalMin,
    createdAt: u.createdAt.toISOString(),
  };
}
