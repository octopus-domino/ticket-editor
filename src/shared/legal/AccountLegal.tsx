import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '@/shared/i18n';
import { isGuest } from '@/shared/session/guest';
import { accountLegalHistory, accountLegalStatus, acceptAccountTerms, LegalApiError } from './api';
import { ConsentFields } from './ConsentFields';
import { useLegalCopy } from './copy';
import { useLegalMode } from './hooks';
import { LegalLinks } from './LegalLinks';
import { termsLink } from './routes';
import { DRAFT_PREVIEW, type AccountLegalStatus, type LegalAcceptance } from './types';

export function AccountLegal() {
  const mode = useLegalMode();
  const locale = useLocale();
  const copy = useLegalCopy();
  const enabled = mode !== null && !isGuest();
  const [status, setStatus] = useState<AccountLegalStatus>();
  const [history, setHistory] = useState<LegalAcceptance[]>();
  const [historyError, setHistoryError] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [checked, setChecked] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const retry = () => setRevision(value => value + 1);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoadError(false);
    void accountLegalStatus(locale).then(
      result => { if (active) setStatus(result); },
      () => { if (active) setLoadError(true); },
    );
    setHistoryError(false);
    void accountLegalHistory().then(
      result => { if (active) setHistory(result); },
      () => { if (active) setHistoryError(true); },
    );
    return () => { active = false; };
  }, [enabled, locale, revision]);

  async function submit() {
    if (!status?.current || checked !== status.current.id || busy) return;
    setBusy(true);
    setMessage('');
    try {
      setStatus(await acceptAccountTerms(status.current));
      retry();
    } catch (error) {
      setChecked(undefined);
      setMessage(error instanceof LegalApiError && error.code === 'LEGAL_VERSION_CHANGED'
        ? copy.Changed : copy['Write failed']);
      retry();
    } finally { setBusy(false); }
  }

  if (!mode && !DRAFT_PREVIEW) return null;
  const accepted = status?.acceptance;
  const previous = history?.filter(event => event.version.id !== accepted?.version.id);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return <section className="legal-account" aria-label={copy.Licensing}>
    <h2>{copy.Licensing}</h2>
    <p>{copy['Purpose unspecified']}</p>
    {DRAFT_PREVIEW && !mode && <p className="legal-preview">{copy.Draft}</p>}
    {enabled && !status && !loadError && <p role="status">{copy.Loading}</p>}
    {loadError && <p role="alert">{copy.Unavailable} <button type="button" onClick={retry}>{copy.Retry}</button></p>}
    {message && <p role="alert">{message}</p>}
    {accepted && <p>
      <Link to={termsLink(accepted.version)}>{copy.Edition} {accepted.version.version}</Link>
      {' · '}{copy.Accepted} <time dateTime={accepted.acceptedAt}>
        {date.format(new Date(accepted.acceptedAt))}
      </time>
    </p>}
    {(status && !accepted || !mode && DRAFT_PREVIEW) && <p>{copy['Not recorded']}</p>}
    {historyError && <p role="alert">{copy.History}: {copy.Unavailable} <button type="button" onClick={retry}>{copy.Retry}</button></p>}
    {previous && previous.length > 0 && <details>
      <summary>{copy.History}</summary>
      <ul>{previous.map(event => <li key={event.version.id}>
        <Link to={termsLink(event.version)}>{copy.Edition} {event.version.version}</Link>
        {' · '}{copy.Accepted} <time dateTime={event.acceptedAt}>{date.format(new Date(event.acceptedAt))}</time>
      </li>)}</ul>
    </details>}
    {status?.current?.requiresAcceptance && !accepted && <div>
      <p>{copy['Acceptance voluntary']}</p>
      <ConsentFields version={status.current} checked={checked === status.current.id}
        onChange={value => setChecked(value ? status.current?.id : undefined)} />
      <button type="button" disabled={busy || checked !== status.current.id} onClick={() => void submit()}>
        {copy.Accept}
      </button>
    </div>}
    <p>{copy['Free use']}</p><p>{copy['Rights separate']}</p>
    <LegalLinks />
  </section>;
}
