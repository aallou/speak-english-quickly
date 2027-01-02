import { SiteFooter } from '../../_site/SiteFooter';
import { AppFrame } from '../../_app/AppFrame';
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
    <AppFrame footer={<SiteFooter locale={locale} />}>
      <main className="container wide">
        <LevelView code={decodeURIComponent(code)} />
      </main>
    </AppFrame>
  );
}
