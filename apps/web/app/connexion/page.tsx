import type { Metadata } from 'next';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'Connexion · SpeakLoop' };

export default function LoginPage() {
  return (
    <main className="container narrow">
      <LoginForm />
    </main>
  );
}
