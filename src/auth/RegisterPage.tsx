import { t as __tr } from '@/shared/i18n';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authStore } from './store';
import './auth.css';
import { AuthProductAside } from './AuthProductAside';
import { useAuthDestination } from './useAuthDestination';
import { LanguageSwitcher } from '@/shared/i18n/LanguageSwitcher';
import { useLocale } from '@/shared/i18n';
import { ConsentFields } from '@/shared/legal/ConsentFields';
import { LegalApiError } from '@/shared/legal/api';
import { useLegalCopy } from '@/shared/legal/copy';
import { useLegalDocument, useLegalMode } from '@/shared/legal/hooks';
import { DRAFT_PREVIEW } from '@/shared/legal/types';
import { AGE_PREVIEW, RegistrationAgeFields, type AgeCategory } from './RegistrationAgeFields';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { destination, suffix } = useAuthDestination();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewChecked, setPreviewChecked] = useState(false);
  const [serverRequires, setServerRequires] = useState(false);
  const [confirmed, setConfirmed] = useState<string>();
  const [age, setAge] = useState<AgeCategory>();
  const locale = useLocale();
  const mode = useLegalMode();
  const copy = useLegalCopy();
  const required = serverRequires || mode === 'ACCEPTANCE_REQUIRED';
  const { document, error: documentError, retry } = useLegalDocument('TERMS_OF_USE', locale, undefined, required);
  const agePreview = AGE_PREVIEW && !required;
  const canSubmit = (!agePreview || age === 'ADULT') &&
    (!required || (document && confirmed === document.version.id));

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!canSubmit || busy) return;
    setError(null);
    setBusy(true);
    try {
      const version = document?.version;
      const presented = required && version
        ? { id: version.id, locale: version.locale, contentHash: version.contentHash } : undefined;
      await authStore.register(email, password, name || undefined, presented, agePreview ? age : undefined);
      navigate(destination, { replace: true });
    } catch (err) {
      if (err instanceof LegalApiError) {
        setConfirmed(undefined);
        if (err.code === 'LEGAL_ACCEPTANCE_REQUIRED' || err.code === 'LEGAL_VERSION_CHANGED') {
          setServerRequires(true);
          retry();
          setError(err.code === 'LEGAL_VERSION_CHANGED' ? copy.Changed : copy['Review required']);
        } else {
          setError(copy['Write failed']);
        }
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-root">
      <AuthProductAside />

      <main className="auth-right">
        <div className="auth-form-wrap">
          <LanguageSwitcher />
          <Link to="/" className="auth-back">
            {__tr("← На главную")}</Link>

          <h1 className="auth-title">{__tr("Создать аккаунт")}</h1>
          <p className="auth-subtitle">{__tr("Сохраните свои шаблоны и создавайте документы из данных.")}</p>

          <form className="auth-form" onSubmit={submit}>
            <div className="auth-field">
              <label htmlFor="email">{__tr("Email")}</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className={`auth-input${error ? ' error' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="auth-field">
              <label htmlFor="name">{__tr("Имя (необязательно)")}</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                className="auth-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="password">{__tr("Пароль (минимум 8 символов)")}</label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                className={`auth-input${error ? ' error' : ''}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {(required || DRAFT_PREVIEW) && <div className="legal-registration-copy">
              <p>{copy['Free use']}</p><small>{copy['Registration age']}</small>
            </div>}
            {required && !document && (documentError
              ? <p role="alert">{copy.Unavailable} <button type="button" onClick={retry}>{copy.Retry}</button></p>
              : <p role="status">{copy.Loading}</p>)}
            {required && document && <ConsentFields version={document.version}
              checked={confirmed === document.version.id}
              onChange={value => setConfirmed(value ? document.version.id : undefined)} />}
            {DRAFT_PREVIEW && !required && <div>
              <p className="legal-preview">{copy.Draft}</p>
              <ConsentFields version={{ version: 'fixture-preview', locale: 'ru' }} checked={previewChecked}
                onChange={setPreviewChecked} preview />
            </div>}
            {agePreview && <RegistrationAgeFields age={age} setAge={setAge} />}
            {error && <div role="alert" className="auth-error">{error}</div>}

            <button type="submit" disabled={busy || !canSubmit} className="auth-submit">
              {busy ? __tr("Создание…") : __tr("Создать аккаунт →")}
            </button>
          </form>

          <p className="auth-footer">
            {__tr("Уже есть аккаунт?")}<Link to={`/login${suffix}`}>{__tr("Войти")}</Link>
          </p>
        </div>
      </main>
    </div>
  );
};
