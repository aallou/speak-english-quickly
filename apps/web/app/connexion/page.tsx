import type { Metadata } from 'next';
import { LoginForm } from './LoginForm';
import { AppFrame } from '../_app/AppFrame';

export const metadata: Metadata = { title: 'Connexion · SpeakLoop' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ suite?: string }>;
}) {
  const { suite } = await searchParams;
  // Retour après connexion : chemin interne seulement (pas de redirection vers un autre site).
  const next = suite && suite.startsWith('/') && !suite.startsWith('//') ? suite : null;
  return (
    <AppFrame>
      <main className="container narrow">
        <LoginForm next={next} />
      </main>
    </AppFrame>
  );
}
