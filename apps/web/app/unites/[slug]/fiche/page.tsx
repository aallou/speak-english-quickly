import { SheetPage } from './SheetPage';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <main className="container">
      <SheetPage slug={decodeURIComponent(slug)} />
    </main>
  );
}
