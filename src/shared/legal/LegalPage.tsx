import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useLocale } from '@/shared/i18n';
import { LegalLinks } from './LegalLinks';
import { LegalMarkdown } from './LegalMarkdown';
import { useLegalCopy } from './copy';
import { useLegalDocument } from './hooks';
import { LEGAL_ROUTES } from './routes';
import { DRAFT_PREVIEW } from './types';
import { staticLegalDocument } from './StaticLegalDocument';
import './legal.css';

type Route = typeof LEGAL_ROUTES[number];
type Drafts = typeof import('./previewFixtures');

export function LegalPage({ route }: { route: Route }) {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const { locale: routeLocale } = useParams();
  const [drafts, setDrafts] = useState<Drafts>();
  const locale = useLocale();
  const copy = useLegalCopy();
  const explicitVersion = params.get('version') ?? undefined;
  const isDraft = DRAFT_PREVIEW && !explicitVersion;
  const built = !isDraft && !explicitVersion && !params.has('locale') ? staticLegalDocument(pathname) : undefined;
  const { document: live, error, retry } = useLegalDocument(
    route.type, params.get('locale') ?? routeLocale ?? built?.version.locale ?? locale, explicitVersion, !isDraft,
  );
  const legal = live ?? built;
  const title = copy[route.title];
  useEffect(() => {
    if (import.meta.env.DEV && isDraft) void import('./previewFixtures').then(setDrafts);
  }, [isDraft]);
  useEffect(() => {
    if (!built) document.title = `${title} — CoDoc`;
  }, [built, title]);

  const text = isDraft ? drafts?.DRAFTS[route.type] : legal?.content;
  const shownLocale = isDraft ? 'ru' : legal?.version.locale;
  const isLicensing = route.type === 'LICENSING_POLICY';
  const unavailable = (!text && error) || (isDraft && drafts && !text);

  const language = shownLocale && new Intl.DisplayNames([locale], { type: 'language' }).of(shownLocale);

  return <div className="legal-shell">
    <header className="legal-site-header">
      <Link to="/" className="legal-brand">CoDoc</Link>
      <LegalLinks />
    </header>
    <main className={isLicensing ? 'legal-page legal-page-wide' : 'legal-page'}>
    <Link to="/">{copy.Back}</Link>
    {isDraft && <p className="legal-preview">{copy.Draft}</p>}
    {shownLocale && <p className="legal-edition">{copy.Language}: {language}
      {legal && <> · {copy.Edition} {legal.version.version} · {copy['Effective date']}{' '}
        <time dateTime={legal.version.effectiveAt}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(legal.version.effectiveAt))}</time>
      </>}
    </p>}
    {unavailable && <><h1>{copy[route.title]}</h1><p role="alert">{copy.Unavailable}</p>
      {!isDraft && <button type="button" onClick={retry}>{copy.Retry}</button>}</>}
    {!text && !unavailable && <p role="status">{copy.Loading}</p>}
    {text && <article lang={shownLocale}><LegalMarkdown text={text} /></article>}
    {isDraft && isLicensing && drafts && <>
      <div className="legal-options" lang="ru">{drafts.draftCards.map(([name, status, description]) =>
        <article key={name}><h2>{name}</h2><strong>{status}</strong><p>{description}</p></article>)}</div>
      <h2>FAQ</h2>
      <div lang="ru">{drafts.draftFaq.map(({ question, answer }) =>
        <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    </>}
    {text && isLicensing && <p className="legal-links">
      <Link to="/register">{copy['Use CoDoc']}</Link>
      <Link to="/terms/">{copy['Open terms']}</Link>
      <Link to="/commercial-license/">{copy['Commercial license']}</Link>
    </p>}
    {isDraft && route.type === 'COMMERCIAL_TERMS' && <p>{copy['No contact']}</p>}
    </main>
    <footer className="legal-site-footer"><Link to="/" className="legal-brand">CoDoc</Link><LegalLinks /></footer>
  </div>;
}
