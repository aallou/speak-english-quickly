import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { LOGIN_CODE } from '@speakloop/core';

/** Code à 6 chiffres tiré au hasard (générateur cryptographique). */
export function generateLoginCode(): string {
  return randomInt(0, 10 ** LOGIN_CODE.length)
    .toString()
    .padStart(LOGIN_CODE.length, '0');
}

/** Empreinte du code, liée à l'email : une fuite de la table ne révèle aucun code utilisable. */
export function hashLoginCode(secret: string, email: string, code: string): string {
  return createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Jeton de session (256 bits) ; seule son empreinte SHA-256 est stockée. */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
