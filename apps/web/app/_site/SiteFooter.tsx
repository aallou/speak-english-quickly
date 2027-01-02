import type { Locale } from '@speakloop/i18n';
import Link from 'next/link';
import { PAGES } from './routes';

const LABELS = {
  fr: {
    legal: 'Mentions légales',
    privacy: 'Confidentialité',
    terms: 'CGU',
    tagline: 'Parlez anglais, pas seulement le comprendre.',
  },
  en: {
    legal: 'Legal notice',
    privacy: 'Privacy',
    terms: 'Terms of use',
    tagline: 'Speak English, not just understand it.',
  },
} as const;

export function SiteFooter({ locale }: { locale: Locale }) {
  const l = LABELS[locale];
  return (
    <footer className="site-footer">
      <div>
        <b>SpeakLoop</b>
        <p className="small">{l.tagline}</p>
      </div>
      <nav className="row">
        <Link href={PAGES.legal[locale]}>{l.legal}</Link>
        <Link href={PAGES.privacy[locale]}>{l.privacy}</Link>
        <Link href={PAGES.terms[locale]}>{l.terms}</Link>
      </nav>
      <p className="small">© {new Date().getFullYear()} SpeakLoop</p>
    </footer>
  );
}
