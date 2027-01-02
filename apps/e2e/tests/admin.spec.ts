import { expect, test } from '@playwright/test';
import { chooseAccentIfAsked, expectAccessible, signIn, state, uniqueEmail } from './helpers';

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

  test('codes d’activation : qui a utilisé quoi, révocation', async ({ page, browser }) => {
    await signIn(page, state().admin, `/connexion?suite=${encodeURIComponent('/admin/codes')}`);
    if (!page.url().endsWith('/admin/codes')) await page.goto('/admin/codes');

    // Un lot neuf, pour ne pas toucher aux codes des autres tests.
    await page.getByRole('button', { name: 'Lots et création' }).click();
    const name = `E2E révocation ${Date.now()}`;
    await page.getByPlaceholder('B1 · un an').fill(name);
    const form = page.getByTestId('batch-form');
    await form.locator('input[max="5000"]').fill('3');
    await form.getByRole('button', { name: 'Créer les codes' }).click();
    await page.getByRole('button', { name: 'Voir les codes', exact: true }).click();
    const list = page.getByTestId('codes-list');
    await expect(list.locator('tbody tr')).toHaveCount(3);
    const code = (await list.locator('td.code-text').first().textContent())!;

    // Un apprenant utilise le premier code.
    const learner = await browser.newContext({ locale: 'fr-FR' });
    const student = await learner.newPage();
    const email = uniqueEmail('revoque');
    await signIn(student, email);
    await chooseAccentIfAsked(student);
    await student.goto('/activer', { waitUntil: 'networkidle' });
    await student.getByLabel("Code d'activation").fill(code);
    await student.getByRole('button', { name: 'Activer' }).click();
    await expect(student.getByTestId('activated')).toBeVisible();

    await list.getByLabel('Code, email ou prénom').fill(email);
    await list.getByRole('button', { name: 'Rechercher' }).click();
    await expect(list.locator('tbody tr')).toHaveCount(1);
    const row = list.locator('tbody tr', { hasText: code });
    await expect(row).toContainText('Utilisé');
    await expect(row.getByRole('link', { name: email })).toBeVisible();
    await expectAccessible(page);

    await list.getByLabel('Code, email ou prénom').fill('');
    await list.getByRole('button', { name: 'Rechercher' }).click();
    await expect(list.locator('tbody tr')).toHaveCount(3);
    await list.getByLabel('Sélectionner tous les codes de la page').check();
    await list.getByRole('button', { name: 'Révoquer la sélection (3)' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/Retirer aussi l’accès/).check();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Révoquer' }).click();
    await expect(list.getByRole('status')).toHaveText('3 codes révoqués, 1 accès retiré.');
    await expect(list.locator('tbody .pill-revoked')).toHaveCount(3);
    await expect(row).toContainText('accès terminé');
    await learner.close();
  });
});
