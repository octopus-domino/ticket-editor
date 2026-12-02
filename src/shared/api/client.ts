import { getHttpSession } from './session';
import { t } from '@/shared/i18n/core';
import { guestRead, guestRemove, isGuest } from '@/shared/session/guest';
import { permitGuestAuthorAction } from '@/shared/session/guestAuthorGuard';
import { guestApi,guestGenerationBody } from './guestApi';
import { describeApiFailure } from './businessErrors';
import { resolveApiBase } from './resolveApiBase';

const API_BASE = resolveApiBase(import.meta.env.VITE_API_BASE as string | undefined, import.meta.env.PROD);

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      return await getHttpSession().refresh();
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  if(isGuest()){
    const guestUrl=new URL(String(input),window.location.origin);
    const renderOrRecognize = guestUrl.pathname.startsWith('/api/export/') ||
      guestUrl.pathname.startsWith('/api/recognition') ||
      ['/api/generate/sync', '/api/generate/preview'].includes(guestUrl.pathname);
    const method = (init.method ?? 'GET').toUpperCase();
    // Background saves preserve an open local draft even when the proof expires.
    const checkpoint = method === 'PUT' && /^\/api\/workspace\/documents\/[^/]+\/content$/u.test(guestUrl.pathname);
    const localAuthorAction = !checkpoint && (method === 'POST' || method === 'PUT') &&
      /^\/api\/(?:templates|schemas|data-models|workspace\/(?:documents|folders))(?:\/|$)/u.test(guestUrl.pathname);
    const declined = () => Response.json({
      code: 'LEGAL_ACCEPTANCE_REQUIRED', error: t('Action unavailable'),
    }, { status: 409 });

    const serverAuthorAction = renderOrRecognize && method === 'POST';
    if ((serverAuthorAction || localAuthorAction) && !await permitGuestAuthorAction(localAuthorAction)) return declined();
    if (renderOrRecognize) {
      const body=guestUrl.pathname.startsWith('/api/generate/')?JSON.stringify(guestGenerationBody(String(init.body))):init.body;
      const request = () => {
        const headers = new Headers({ 'Content-Type': 'application/json' });
        const proof = guestRead('legal-proof');
        if (proof) headers.set('X-CoDoc-Guest-Legal', proof);
        return fetch(API_BASE + guestUrl.pathname.replace('/api/', '/api/guest/') + guestUrl.search,
          { ...init, body, credentials: 'omit', headers, signal: init.signal ?? AbortSignal.timeout(60_000) });
      };
      const response = await request();
      if (response.status === 400 || response.status === 409) {
        const error = await response.clone().json().catch(() => undefined);
        if (error?.code === 'LEGAL_VERSION_CHANGED' || error?.code === 'LEGAL_ACCEPTANCE_REQUIRED') {
          guestRemove('legal-proof');
          if (await permitGuestAuthorAction() && guestRead('legal-proof'))
            return describeApiFailure(await request());
        }
      }
      return describeApiFailure(response);
    }
    return guestApi(guestUrl,init);
  }
  const url = typeof input === 'string' && input.startsWith('/') ? API_BASE + input : input;

  const doFetch = async (token: string | null) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    try {
      return await fetch(url, {
        ...init,
        headers,
        credentials: 'include',
        signal: init.signal ?? AbortSignal.timeout(30_000),
      });
    } catch {
      throw new Error(t('Network error. Check your connection.'));
    }
  };

  const token = getHttpSession().token();
  let res = await doFetch(token);

  // Если бэкенд вернул 401 (а не 302) — пробуем обновить токен
  if (res.status === 401) {
    const currentToken = getHttpSession().token();
    if (currentToken !== token) return currentToken ? doFetch(currentToken) : res;
    const ok = await tryRefresh();
    if (ok) {
      const newToken = getHttpSession().token();
      res = await doFetch(newToken);
    } else if (getHttpSession().token() === token) {
      getHttpSession().clear();
    }
  }
  return describeApiFailure(res);
}

export { API_BASE };
