import { SiteFooter } from '../../_site/SiteFooter';
import { SiteHeader } from '../../_site/SiteHeader';
import { getLocale } from '../../lib/locale-server';
import { LevelView } from './LevelView';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code);
  const fr = (await getLocale()) === 'fr';
  return {
    title: fr ? `Niveau ${code}` : `Level ${code}`,
    description: fr
      ? `Les modules et unités du niveau ${code} de SpeakLoop.`
      : `The modules and units of SpeakLoop level ${code}.`,
  };
}

export default async function LevelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const locale = await getLocale();
  return (
    <>
      <SiteHeader />
      <main className="container">
        <LevelView code={decodeURIComponent(code)} />
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
