import { UnitEditor } from '../../UnitEditor';

export default async function AdminUnitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <UnitEditor slug={slug} />;
}
