import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLocale } from '@/shared/i18n';
import { ConsentFields } from '@/shared/legal/ConsentFields';
import { LegalApiError } from '@/shared/legal/api';
import { useLegalCopy } from '@/shared/legal/copy';
import { useLegalDocument } from '@/shared/legal/hooks';
import { authApi } from './api';
import { authStore } from './store';
import { consumeOAuthDestination } from './useAuthDestination';
import { RegistrationAgeFields, type AgeCategory } from './RegistrationAgeFields';

export function OAuthConsentPage({ agePreview = false }: { agePreview?: boolean }) {
  const navigate = useNavigate();
  const copy = useLegalCopy();
  const locale = useLocale();
  const { document, error, retry } = useLegalDocument('TERMS_OF_USE', locale, undefined, !agePreview);
  const [checked, setChecked] = useState<string>();
  const [age, setAge] = useState<AgeCategory>();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const canSubmit = agePreview ? age === 'ADULT' : document && checked === document.version.id;

  async function submit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const session = await authApi.completeOAuth(document?.version, agePreview ? age : undefined);
      authStore.setSession(session.accessToken, session.user);
      navigate(consumeOAuthDestination(), { replace: true });
    } catch (failure) {
      setChecked(undefined);
      const changed = failure instanceof LegalApiError && failure.code === 'LEGAL_VERSION_CHANGED';
      setFeedback(changed ? copy.Changed : agePreview ? copy['Registration failed'] : copy['Write failed']);
      if (changed) retry();
    } finally { setBusy(false); }
  }

  return <main className="legal-page">
    <h1>{agePreview ? copy.Draft : copy['Account heading']}</h1>
    {!agePreview && <>
      <p>{copy['Free use']}</p>
      <p>{copy['Registration age']}</p>
      <p>{copy['Review required']}</p>
    </>}
    {feedback && <p role="alert">{feedback}</p>}
    {!agePreview && error && <p role="alert">{copy.Unavailable} <button type="button" onClick={retry}>{copy.Retry}</button></p>}
    {!agePreview && !error && !document && <p role="status">{copy.Loading}</p>}
    {agePreview && <>
      <RegistrationAgeFields age={age} setAge={setAge} />
      <button type="button" disabled={busy || !canSubmit} onClick={() => void submit()}>{copy.Continue}</button>
    </>}
    {!agePreview && document && <>
      <ConsentFields version={document.version} checked={checked === document.version.id}
        onChange={value => setChecked(value ? document.version.id : undefined)} />
      <button type="button" disabled={busy || checked !== document.version.id} onClick={() => void submit()}>
        {copy.Accept}
      </button>
    </>}
    <p><Link to="/login" replace>{copy.Back}</Link></p>
  </main>;
}
