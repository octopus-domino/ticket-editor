import { API_BASE, authFetch } from '@/shared/api/client';
import type { AccountLegalStatus, LegalAcceptance, LegalDocument, LegalMode, LegalType, Presentation } from './types';

export class LegalApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export async function decodeLegal<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => undefined);
  if (!response.ok || data === undefined) {
    throw new LegalApiError(response.status, data?.code ?? '', data?.error ?? `HTTP ${response.status}`);
  }
  return data as T;
}

function publicFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(API_BASE + path, { signal: AbortSignal.timeout(6000), credentials: 'omit', ...init });
}

let knownMode: LegalMode | null | undefined;
let modeLoadedAt = 0;
let loadingMode: Promise<LegalMode | null> | undefined;
export function getLegalMode(refresh = false): Promise<LegalMode | null> {
  if (!refresh && knownMode !== undefined && Date.now() - modeLoadedAt < 30_000)
    return Promise.resolve(knownMode);
  if (loadingMode) return loadingMode;
  loadingMode = (async () => {
    try {
      const response = await publicFetch('/api/legal/config');
      if (response.status === 404) {
        knownMode = null;
      } else {
        const { mode } = await decodeLegal<{ mode: LegalMode }>(response);
        knownMode = mode === 'PUBLISHED' || mode === 'ACCEPTANCE_REQUIRED' ? mode : null;
      }
    } catch {
      return knownMode ?? null;
    } finally {
      loadingMode = undefined;
    }
    modeLoadedAt = Date.now();
    return knownMode;
  })();
  return loadingMode;
}

export function readLegal(type: LegalType, locale: string, version?: string) {
  const edition = version === undefined ? '' : '/versions/' + encodeURIComponent(version);
  const exact = version === undefined ? '' : '&exact=true';
  return publicFetch(`/api/legal/documents/${type}${edition}?locale=${encodeURIComponent(locale)}${exact}`)
    .then(decodeLegal<LegalDocument>);
}

export function accountLegalStatus(locale: string) {
  return authFetch(`/api/account/legal/status?locale=${encodeURIComponent(locale)}`)
    .then(decodeLegal<AccountLegalStatus>);
}

export function accountLegalHistory() {
  return authFetch('/api/account/legal/acceptances').then(decodeLegal<LegalAcceptance[]>);
}

export function legalPost(presented: Presentation) {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: presented.id, locale: presented.locale, contentHash: presented.contentHash }),
  };
}

export function acceptAccountTerms(presented: Presentation) {
  return authFetch('/api/account/legal/acceptances', legalPost(presented))
    .then(decodeLegal<AccountLegalStatus>);
}

export async function verifyGuestProof(proof: string): Promise<boolean> {
  const response = await publicFetch('/api/legal/guest/status', {
    headers: { 'X-CoDoc-Guest-Legal': proof },
  });
  if (response.status === 204) return true;
  if ([400, 404, 409].includes(response.status)) return false;
  throw new LegalApiError(response.status, '', 'Guest legal status unavailable');
}

export function acceptGuestTerms(presented: Presentation) {
  return publicFetch('/api/legal/guest/acceptances', legalPost(presented))
    .then(decodeLegal<{ proof: string }>);
}
