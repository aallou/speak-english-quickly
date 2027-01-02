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
    // Menu de l'application (replié derrière un bouton sur mobile).
    const menu = page.getByRole('navigation', { name: 'Menu de l’application' });
    await page.locator('.app-side').waitFor();
    const toggle = page.getByRole('button', { name: /Menu/ });
    if (await toggle.isVisible()) await toggle.click();
    await expect(menu.getByRole('link', { name: 'Mon parcours' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(menu.getByRole('link', { name: 'Mon niveau · B1' })).toBeVisible();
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

  test('fin d’unité : félicitations puis retour aux unités du niveau', async ({ page }) => {
    // Écoutes en invité (accélérées), reprises à la connexion.
    await page.goto('/unites/b1-m01-unit-01');
    await expect(page.getByTestId('listen-count')).toBeVisible();
    for (let n = 1; n <= 3; n++) await listenOnce(page, n);
    await signIn(
      page,
      uniqueEmail('fin'),
      `/connexion?suite=${encodeURIComponent('/unites/b1-m01-unit-01')}`,
    );
    await chooseAccentIfAsked(page);
    // Réponse orale : le micro n'existe pas en test, on valide l'étape par l'API.
    const res = await page.request.post('http://localhost:4000/v1/units/b1-m01-unit-01/steps', {
      data: { step: 'speak' },
      headers: { origin: 'http://localhost:3000' },
    });
    expect(res.ok()).toBe(true);
    await page.goto('/unites/b1-m01-unit-01');
    await page.getByRole('button', { name: 'Oral' }).click();
    await page.getByRole('button', { name: "Terminer l'unité" }).click();
    const dialog = page.getByRole('dialog', { name: 'Félicitations !' });
    await expect(dialog).toContainText('The first step');
    // Contraste mesuré une fois l'animation d'apparition terminée.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await expectAccessible(page);
    await page.waitForURL(/\/niveaux\/B1$/, { timeout: 8000 });
  });

  test('écoute comptée même onglet en arrière-plan, étapes suivantes verrouillées', async ({
    page,
  }) => {
    await signIn(page, uniqueEmail('ecoute'));
    await chooseAccentIfAsked(page);
    // Onglet en arrière-plan ou fenêtre masquée : le navigateur suspend les animations
    // (requestAnimationFrame). L'écoute doit quand même être comptée.
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
    });
    await page.goto('/unites/b1-m01-unit-01');
    await expect(page.getByTestId('listen-count')).toContainText('0 sur 3');
    // Tant que le texte n'est pas débloqué, on ne peut pas sauter les étapes.
    for (const step of ['shadow', 'read', 'vocabulary', 'speak'])
      await expect(page.getByTestId(`step-${step}`)).toBeDisabled();
    await page.evaluate(() => {
      document.querySelector('audio')!.playbackRate = 4;
    });
    await page.locator('button.play').click();
    // Sondage par minuterie : celui par défaut passe par requestAnimationFrame, coupé ici.
    await page.waitForFunction(() => document.querySelector('audio')!.ended, null, {
      polling: 250,
      timeout: 45_000,
    });
    await expect(page.getByTestId('listen-count')).toContainText('1 sur 3');
    await expect(page.getByText('Écoute comptée.')).toBeVisible();
    await expect(page.getByTestId('step-shadow')).toBeDisabled();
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
