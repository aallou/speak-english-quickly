import { expect, test } from '@playwright/test';
import { expectAccessible } from './helpers';

test.describe('site public', () => {
  test('accueil en français, lien vers l’anglais, métadonnées de langue', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Parlez anglais/);
    await expect(page.locator('link[rel=alternate][hreflang=en]')).toHaveAttribute('href', /\/en$/);
    await expectAccessible(page);
    await page.getByRole('navigation').getByText('English').click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Speak English/);
    await expectAccessible(page);
  });

  for (const path of [
    '/methode',
    '/tarifs',
    '/mentions-legales',
    '/confidentialite',
    '/cgu',
    '/en/method',
    '/en/privacy',
  ]) {
    test(`page ${path}`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);
    });
  }

  test('catalogue des niveaux', async ({ page }) => {
    await page.goto('/niveaux');
    await expect(page.getByRole('link', { name: /B1/ }).first()).toBeVisible();
    // Sans code, aucun niveau n'est activé : tous sont grisés (B1 reste ouvert pour l'unité gratuite).
    await expect(page.getByTestId('level-locked')).toHaveCount(6);
    await expectAccessible(page);
  });

  test('page du niveau B1 : modules non activés grisés', async ({ page }) => {
    await page.goto('/niveaux/B1');
    // Sans code : le module 1 a son unité gratuite, les 11 autres modules sont grisés.
    await expect(page.getByTestId('module-locked')).toHaveCount(11);
    await expect(page.getByTestId('module-locked').first()).toContainText('Non activé');
    await expectAccessible(page);
  });

  test('robots et plan du site', async ({ request }) => {
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /admin');
    expect(await (await request.get('/sitemap.xml')).text()).toContain('/en/method');
  });
});
