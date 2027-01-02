import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';
export const STATE_FILE = join(import.meta.dirname, '..', '.e2e-state.json');

/** Données préparées par global-setup : codes d'activation et compte admin. */
export function state(): { codes: string[]; admin: string } {
  return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
}

export const uniqueEmail = (tag: string) =>
  `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@exemple.test`;

/** Emails reçus par cette adresse, du plus récent au plus ancien, lus dans Mailpit. */
async function inbox(email: string): Promise<{ Snippet: string }[]> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  return ((await res.json()) as { messages: { Snippet: string }[] }).messages;
}

/** Code de connexion reçu après les `already` emails déjà présents (compte déjà connecté une fois). */
async function loginCode(email: string, already: number): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const messages = await inbox(email);
    const code = messages.length > already && messages[0]?.Snippet.match(/\b\d{6}\b/)?.[0];
    if (code) return code;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Aucun code reçu pour ${email}`);
}

/** Connexion par code : saisie de l'email, lecture du code dans Mailpit, saisie du code. */
export async function signIn(page: Page, email: string, path = '/connexion') {
  await page.goto(path);
  await page.getByLabel(/e-?mail/i).fill(email);
  const already = (await inbox(email)).length;
  await page.locator('button[type=submit]').click();
  const code = await loginCode(email, already);
  await page.locator('input[inputmode=numeric]').fill(code);
  await page.locator('button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/connexion'));
}

/** Aucune violation d'accessibilité grave ou critique (WCAG 2.1 AA) sur la page. */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious.map((v) => `${v.id} (${v.nodes.length}) : ${v.help} → ${v.nodes[0]?.target.join(' ')}`),
  ).toEqual([]);
}

/** Lit l'audio de l'unité jusqu'au bout, en accéléré, pour compter une écoute. */
export async function listenOnce(page: Page, n: number) {
  await page.evaluate(() => {
    const a = document.querySelector('audio')!;
    a.currentTime = 0;
    a.playbackRate = 16;
  });
  await page.locator('button.play').click();
  await expect(page.getByTestId('listen-count')).toContainText(new RegExp(`\\b${n}\\b`), {
    timeout: 30_000,
  });
  await page.waitForFunction(() => document.querySelector('audio')!.paused);
}

/** Premier passage d'un nouveau compte : choix de l'accent (puis l'application propose le test). */
export async function chooseAccentIfAsked(
  page: Page,
  accent: 'Américain' | 'Britannique' = 'Américain',
) {
  if (!page.url().includes('/bienvenue/accent')) return;
  await page.getByRole('radio', { name: new RegExp(accent) }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForURL(/\/positionnement/);
}
