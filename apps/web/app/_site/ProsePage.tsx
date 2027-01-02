import type { Locale } from '@speakloop/i18n';
import Link from 'next/link';
import type { PageId } from './routes';
import { SitePage } from './SitePage';

export interface Prose {
  title: string;
  description: string;
  intro?: string;
  updated?: string;
  sections: { h: string; p: string[] }[];
  cta?: { label: string; href: string }[];
}

/** Page de texte du site public (méthode, tarifs, pages légales). */
export function ProsePage({ locale, page, prose }: { locale: Locale; page: PageId; prose: Prose }) {
  return (
    <SitePage locale={locale} page={page}>
      <main className="container narrow prose stack">
        <h1>{prose.title}</h1>
        {prose.updated && <p className="muted small">{prose.updated}</p>}
        {prose.intro && <p className="lead">{prose.intro}</p>}
        {prose.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </section>
        ))}
        {prose.cta && (
          <div className="row">
            {prose.cta.map((c, i) => (
              <Link
                key={c.href}
                className={`button ${i === 0 ? 'primary' : 'secondary'}`}
                href={c.href}
              >
                {c.label}
              </Link>
            ))}
          </div>
        )}
      </main>
    </SitePage>
  );
}
