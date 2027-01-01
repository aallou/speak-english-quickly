import { LevelView } from './LevelView';

export default async function LevelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <main className="container">
      <LevelView code={decodeURIComponent(code)} />
    </main>
  );
}
