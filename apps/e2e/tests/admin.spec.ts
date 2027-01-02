import { expect, test } from '@playwright/test';
import { expectAccessible, signIn, state } from './helpers';

test.describe('back-office', () => {
  test('réservé aux admins', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/connexion/);
  });

  test('contenu, éditeur d’unité et paramètres', async ({ page }) => {
    await signIn(page, state().admin, `/connexion?suite=${encodeURIComponent('/admin')}`);
    if (!page.url().endsWith('/admin')) await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Contenu' })).toBeVisible();
    const menu = page.getByRole('navigation', { name: 'Menu du back-office' });
    await expect(menu.getByRole('link', { name: 'Contenu' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expectAccessible(page);

    await page.getByRole('link', { name: 'The first step' }).click();
    await expect(page.getByRole('button', { name: 'Texte et phrases' })).toBeVisible();
    await page.getByRole('button', { name: /Vocabulaire/ }).click();
    await expect(page.locator('table input').first()).toBeVisible();

    await page.goto('/admin/parametres');
    await page.locator('.admin-tabs').getByRole('button', { name: 'C1' }).click();
    const order = page.getByTestId('flag-unitOrder');
    await order.getByRole('combobox').selectOption('free');
    await expect(page.getByText('Enregistré ✓')).toBeVisible();
    await order.getByRole('button', { name: /Revenir/ }).click();
    await expect(order).toContainText('Hérité');
    await expectAccessible(page);
  });
});
