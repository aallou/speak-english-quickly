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
    await expectAccessible(page);
  });

  test('robots et plan du site', async ({ request }) => {
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /admin');
    expect(await (await request.get('/sitemap.xml')).text()).toContain('/en/method');
  });
});
