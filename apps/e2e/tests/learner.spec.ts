import { expect, test } from '@playwright/test';
import {
  chooseAccentIfAsked,
  expectAccessible,
  listenOnce,
  signIn,
  state,
  uniqueEmail,
} from './helpers';

test.describe('parcours apprenant', () => {
  test('invité : 3 écoutes, shadowing, puis compte créé et progression reprise', async ({
    page,
  }) => {
    await page.goto('/unites/b1-m01-unit-01');
    await expect(page.getByTestId('listen-count')).toBeVisible();
    await expectAccessible(page);
    for (let n = 1; n <= 3; n++) await listenOnce(page, n);

    await page.getByRole('button', { name: 'Shadowing' }).click();
    await page.getByRole('button', { name: "J'ai terminé cette étape" }).click();
    await expect(page.getByText('Étape terminée')).toBeVisible();

    const email = uniqueEmail('invite');
    await signIn(page, email);
    // Premier passage : choix de l'accent, puis le tableau de bord.
    await chooseAccentIfAsked(page);
    await page.goto('/tableau-de-bord');
    await expect(page.getByTestId('continue')).toContainText('Lire');
    await expect(page.getByTestId('streak')).toContainText('1');
    await expectAccessible(page);
  });

  test('un code d’activation débloque le niveau B1', async ({ page }, info) => {
    const email = uniqueEmail('code');
    await signIn(page, email, `/connexion?suite=${encodeURIComponent('/activer?niveau=B1')}`);
    await chooseAccentIfAsked(page, 'Britannique');
    if (!page.url().includes('/activer')) await page.goto('/activer?niveau=B1');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByLabel("Code d'activation").fill('SPKL-B1-XXXX-XXXX');
    await page.getByRole('button', { name: 'Activer' }).click();
    await expect(page.locator('.error')).toContainText("n'existe pas");

    // Un code par projet (desktop, mobile) : un code ne sert qu'une fois.
    const code = state().codes[info.project.name === 'mobile' ? 1 : 0]!;
    await page.getByLabel("Code d'activation").fill(code.toLowerCase().replace(/-/g, ' '));
    await page.getByRole('button', { name: 'Activer' }).click();
    await expect(page.getByTestId('activated')).toContainText('B1');

    await page.goto('/compte');
    await expect(page.getByTestId('rights')).toContainText('E2E B1');
    await expectAccessible(page);
  });

  test('le test de positionnement démarre', async ({ page }) => {
    await signIn(
      page,
      uniqueEmail('test'),
      `/connexion?suite=${encodeURIComponent('/positionnement')}`,
    );
    await chooseAccentIfAsked(page);
    await expect(page).toHaveURL(/\/positionnement/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page);
  });
});
