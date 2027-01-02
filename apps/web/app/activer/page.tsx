import { ActivateForm } from './ActivateForm';
import { AppFrame } from '../_app/AppFrame';

export default async function ActivatePage({
  searchParams,
}: {
  searchParams: Promise<{ niveau?: string }>;
}) {
  const { niveau } = await searchParams;
  return (
    <AppFrame>
      <main className="container narrow">
        <ActivateForm level={niveau ?? null} />
      </main>
    </AppFrame>
  );
}
