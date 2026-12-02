import { useEffect, useState } from 'react';
import { useLocale } from '@/shared/i18n';
import { guestRead, guestWrite, subscribeGuestLegal } from '@/shared/session/guest';
import { acceptGuestTerms, LegalApiError } from './api';
import { ConsentFields } from './ConsentFields';
import { useLegalCopy } from './copy';
import { useLegalDocument, useLegalMode } from './hooks';

export function GuestTermsNotice({ onReady, required: requiredMode = false }: { onReady?: () => void; required?: boolean }) {
  const mode = useLegalMode();
  const locale = useLocale();
  const copy = useLegalCopy();
  const [needsProof, setNeedsProof] = useState(() => !guestRead('legal-proof'));
  const [confirmed, setConfirmed] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const required = (requiredMode || mode === 'ACCEPTANCE_REQUIRED') && needsProof;
  const { document, error, retry } = useLegalDocument('TERMS_OF_USE', locale, undefined, required);
  useEffect(() => subscribeGuestLegal(() => setNeedsProof(!guestRead('legal-proof'))), []);

  async function submit() {
    if (!document || confirmed !== document.version.id || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { proof } = await acceptGuestTerms(document.version);
      guestWrite('legal-proof', proof);
      onReady?.();
    } catch (failure) {
      setConfirmed(undefined);
      setMessage(failure instanceof LegalApiError && failure.code === 'LEGAL_VERSION_CHANGED'
        ? copy.Changed : copy['Write failed']);
      retry();
    } finally { setBusy(false); }
  }

  if (!required) return null;
  return <section className="legal-notice" aria-label={copy['Account heading']}>
    <p>{copy['Free use']}</p>
    <p>{copy['Review required']}</p>
    {message && <p role="alert">{message}</p>}
    {error && <button type="button" onClick={retry}>{copy.Retry}</button>}
    {document && <>
      <ConsentFields version={document.version} checked={confirmed === document.version.id}
        onChange={value => setConfirmed(value ? document.version.id : undefined)} />
      <button type="button" disabled={confirmed !== document.version.id || busy} onClick={() => void submit()}>
        {copy.Accept}
      </button>
    </>}
  </section>;
}
