import { UnitPage } from './UnitPage';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main className="container narrow">
      <UnitPage slug={decodeURIComponent(slug)} />
    </main>
  );
}
