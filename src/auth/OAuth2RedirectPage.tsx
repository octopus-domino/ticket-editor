import { t as __tr } from '@/shared/i18n';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authStore } from './store';
import { authApi } from './api';
import './auth.css';
import { consumeOAuthDestination } from './useAuthDestination';

import { OAuthConsentPage } from './OAuthConsentPage';
import { AGE_PREVIEW } from './RegistrationAgeFields';

export const OAuth2RedirectPage: React.FC = () => {
  const [params] = useSearchParams();
  if (AGE_PREVIEW && params.get('age-preview') === '1') return <OAuthConsentPage agePreview />;
  return params.get('legal') === '1' ? <OAuthConsentPage /> : <ExistingOAuthCallback />;
};

const ExistingOAuthCallback: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setError(__tr("Токен не получен от сервера"));
      setTimeout(() => navigate('/login', { replace: true }), 3000);
      return;
    }

    authStore.setSession(token, { id: '', email: '', name: __tr("Загрузка…") });

    authApi.me()
      .then((user) => {
        authStore.setSession(token, user);
        navigate(consumeOAuthDestination(), { replace: true });
      })
      .catch((err) => {
        console.error('OAuth2 me() failed:', err);
        authStore.clear();
        setError(__tr("Не удалось получить профиль: ") + (err as Error).message);
        setTimeout(() => navigate('/login', { replace: true }), 3000);
      });
  }, [params, navigate]);

  return (
    <div
      className="auth-root"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gridTemplateColumns: 'unset',
      }}
    >
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <Link to="/" className="auth-brand" style={{ marginBottom: 32, justifyContent: 'center' }}>
          <span className="auth-brand-mark">T</span>
          ticket-editor
        </Link>

        {error ? (
          <div className="auth-error" style={{ marginTop: 24 }}>{error}</div>
        ) : (
          <>
            <h1 className="auth-title" style={{ fontSize: 22, marginTop: 24 }}>
              {__tr("Завершаем вход…")}</h1>
            <p className="auth-subtitle">{__tr("Пара секунд.")}</p>
          </>
        )}
      </div>
    </div>
  );
};
