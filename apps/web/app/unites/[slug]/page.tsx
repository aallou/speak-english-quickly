import { UnitPage } from './UnitPage';
import { AppFrame } from '../../_app/AppFrame';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <AppFrame>
      <main className="container narrow">
        <UnitPage slug={decodeURIComponent(slug)} />
      </main>
    </AppFrame>
  );
}
