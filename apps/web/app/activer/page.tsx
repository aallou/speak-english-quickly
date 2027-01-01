import { ActivateForm } from './ActivateForm';

export default async function ActivatePage({
  searchParams,
}: {
  searchParams: Promise<{ niveau?: string }>;
}) {
  const { niveau } = await searchParams;
  return (
    <main className="container narrow">
      <ActivateForm level={niveau ?? null} />
    </main>
  );
}
