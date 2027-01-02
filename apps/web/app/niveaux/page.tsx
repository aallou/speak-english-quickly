import type { Metadata } from 'next';
import { SiteFooter } from '../_site/SiteFooter';
import { SiteHeader } from '../_site/SiteHeader';
import { getLocale } from '../lib/locale-server';
import { LevelList } from './LevelList';

export async function generateMetadata(): Promise<Metadata> {
  const fr = (await getLocale()) === 'fr';
  return {
    title: fr ? 'Les niveaux' : 'Levels',
    description: fr
      ? 'Six niveaux d’anglais, de A2 à C1, en modules de trois unités et une révision. Première unité gratuite.'
      : 'Six English levels, from A2 to C1, in modules of three units and a review. First unit free.',
  };
}

export default async function LevelsPage() {
  const locale = await getLocale();
  return (
    <>
      <SiteHeader />
      <main className="container">
        <LevelList />
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
