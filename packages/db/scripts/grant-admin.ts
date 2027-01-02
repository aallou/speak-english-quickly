import { createDb } from '../src/client';

/**
 * Donne le rôle admin à un compte (le premier admin ne peut pas être nommé depuis le back-office).
 *   pnpm admin:grant prenom@exemple.fr
 * Le compte est créé s'il n'existe pas ; la personne se connecte ensuite avec le code reçu par email.
 */
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage : pnpm admin:grant <email>');
  process.exit(1);
}
const db = createDb();
try {
  const user = await db.user.upsert({
    where: { email },
    create: { email, role: 'admin' },
    update: { role: 'admin', blockedAt: null },
  });
  console.log(`${user.email} est admin.`);
} finally {
  await db.$disconnect();
}
