import { HOME_TEXT, HomePage } from './_site/HomePage';
import { pageMetadata } from './_site/metadata';

// Régénérée toutes les 10 minutes : la liste des niveaux vient de l'API.
export const revalidate = 600;

export const metadata = pageMetadata('home', 'fr', HOME_TEXT.fr.title, HOME_TEXT.fr.description);

export default function Home() {
  return <HomePage locale="fr" />;
}
