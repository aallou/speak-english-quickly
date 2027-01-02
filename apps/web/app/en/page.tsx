import { HOME_TEXT, HomePage } from '../_site/HomePage';
import { pageMetadata } from '../_site/metadata';

// Régénérée toutes les 10 minutes : la liste des niveaux vient de l'API.
export const revalidate = 600;

export const metadata = pageMetadata('home', 'en', HOME_TEXT.en.title, HOME_TEXT.en.description);

export default function Home() {
  return <HomePage locale="en" />;
}
