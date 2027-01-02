import { createApiClient } from '@speakloop/api-client';
import type { LevelCard } from '@speakloop/core';
import { t, type Locale, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { PAGES } from './routes';
import { SitePage } from './SitePage';

const api = createApiClient(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000');

async function loadLevels(): Promise<LevelCard[]> {
  try {
    return await api.levels();
  } catch {
    return [];
  }
}

export const HOME_TEXT = {
  fr: {
    title: 'SpeakLoop · Parlez anglais, pas seulement le comprendre',
    description:
      'Apprenez à parler anglais avec de vraies histoires : écoute, shadowing, lecture, vocabulaire et oral. Accent américain ou britannique. Première unité de chaque niveau gratuite.',
    hero: 'Parlez anglais, pas seulement le comprendre.',
    intro:
      'Chaque unité est une courte histoire lue par une voix native. Vous l’écoutez, vous la répétez, vous la lisez, puis vous la racontez avec vos mots. C’est ainsi que l’anglais passe de la tête à la bouche.',
    start: 'Commencer gratuitement',
    test: 'Trouver mon niveau',
    code: 'J’ai un code',
    stepsTitle: 'Une méthode en 5 étapes',
    steps: [
      ['Écouter', 'Trois écoutes complètes avant de voir le texte : l’oreille d’abord.'],
      ['Shadowing', 'Phrase par phrase, vous répétez juste après la voix, au même rythme.'],
      ['Lire', 'Le texte s’affiche et se surligne mot à mot pendant l’écoute.'],
      ['Vocabulaire', '15 mots utiles par unité, à réemployer cinq fois à l’oral.'],
      ['Parler', 'Quatre questions pour raconter l’histoire et parler de vous, enregistrées.'],
    ],
    accentTitle: 'Américain ou britannique, vous choisissez',
    accentText:
      'Chaque texte existe avec les deux accents. Choisissez le vôtre au départ, changez quand vous voulez : les écoutes comptent dans les deux.',
    levelsTitle: 'Six niveaux, de A2 à C1',
    levelsText:
      'Chaque niveau compte des modules de trois unités et une révision. Pas sûr de votre niveau ? Le test de positionnement vous le dit en une dizaine de minutes.',
    freeTitle: 'Essayez sans compte',
    freeText:
      'La première unité de chaque niveau est gratuite, sans inscription. Pour continuer, un code d’activation débloque un niveau entier.',
    seeLevels: 'Voir les niveaux',
    seeMethod: 'Découvrir la méthode',
    seePricing: 'Voir les tarifs',
  },
  en: {
    title: 'SpeakLoop · Speak English, not just understand it',
    description:
      'Learn to speak English with real stories: listening, shadowing, reading, vocabulary and speaking. American or British accent. The first unit of every level is free.',
    hero: 'Speak English, not just understand it.',
    intro:
      'Each unit is a short story read by a native voice. You listen to it, repeat it, read it, then tell it in your own words. That is how English moves from your head to your mouth.',
    start: 'Start for free',
    test: 'Find my level',
    code: 'I have a code',
    stepsTitle: 'A method in 5 steps',
    steps: [
      ['Listen', 'Three full listens before you see the text: ears first.'],
      ['Shadowing', 'Sentence by sentence, you repeat right after the voice, at the same pace.'],
      ['Read', 'The text appears and is highlighted word by word as you listen.'],
      ['Vocabulary', '15 useful words per unit, to use five times out loud.'],
      ['Speak', 'Four questions to retell the story and talk about yourself, recorded.'],
    ],
    accentTitle: 'American or British, your choice',
    accentText:
      'Every text comes in both accents. Pick yours at the start and switch whenever you like: listens count in both.',
    levelsTitle: 'Six levels, from A2 to C1',
    levelsText:
      'Each level is made of modules of three units and a review. Not sure of your level? The placement test tells you in about ten minutes.',
    freeTitle: 'Try it without an account',
    freeText:
      'The first unit of every level is free, no sign-up needed. To go further, an activation code unlocks a whole level.',
    seeLevels: 'See the levels',
    seeMethod: 'Discover the method',
    seePricing: 'See pricing',
  },
} as const;

/** Accueil du site public (F-71). */
export async function HomePage({ locale }: { locale: Locale }) {
  const x = HOME_TEXT[locale];
  const levels = await loadLevels();
  return (
    <SitePage locale={locale} page="home">
      <main>
        <section className="hero">
          <div className="container stack">
            <h1>{x.hero}</h1>
            <p className="lead">{x.intro}</p>
            <div className="row">
              <Link className="button primary" href="/niveaux">
                {x.start}
              </Link>
              <Link className="button secondary" href="/positionnement">
                {x.test}
              </Link>
              <Link className="button secondary" href="/activer">
                {x.code}
              </Link>
            </div>
          </div>
        </section>

        <section className="container stack site-section">
          <h2>{x.stepsTitle}</h2>
          <ol className="method-steps">
            {x.steps.map(([name, text], i) => (
              <li key={name} className="card">
                <span className="step-number">{i + 1}</span>
                <b>{name}</b>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
          <Link href={PAGES.method[locale]}>{x.seeMethod} →</Link>
        </section>

        <section className="container site-section grid-2">
          <div className="card stack">
            <h2>{x.accentTitle}</h2>
            <p>{x.accentText}</p>
          </div>
          <div className="card stack">
            <h2>{x.freeTitle}</h2>
            <p>{x.freeText}</p>
            <Link href={PAGES.pricing[locale]}>{x.seePricing} →</Link>
          </div>
        </section>

        <section className="container stack site-section">
          <h2>{x.levelsTitle}</h2>
          <p>{x.levelsText}</p>
          {levels.length > 0 && (
            <ul className="home-levels">
              {levels.map((level) => (
                <li key={level.code}>
                  <Link
                    href={`/niveaux/${encodeURIComponent(level.code)}`}
                    className={`card plain ${level.unitsAvailable > 0 ? '' : 'level-locked'}`}
                  >
                    <span className="level-code">{level.code}</span>
                    <b>{t(locale, `level.name.${level.code}` as MessageKey)}</b>
                    <span className="muted small">
                      {level.unitsAvailable > 0
                        ? t(locale, 'level.units', { count: level.unitsAvailable })
                        : t(locale, 'catalog.comingSoon')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="home-cta">
            <Link className="button primary" href="/niveaux">
              {x.seeLevels}
            </Link>
          </div>
        </section>
      </main>
    </SitePage>
  );
}
