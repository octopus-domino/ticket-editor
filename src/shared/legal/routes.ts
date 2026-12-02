import type { LegalType } from './types';

export const LEGAL_ROUTES = [
  { path: '/terms/', type: 'TERMS_OF_USE', title: 'Terms of use' },
  { path: '/licensing/', type: 'LICENSING_POLICY', title: 'Licensing' },
  { path: '/privacy/', type: 'PRIVACY_POLICY', title: 'Privacy policy' },
  { path: '/commercial-license/', type: 'COMMERCIAL_TERMS', title: 'Commercial license' },
  { path: '/third-party-licenses/', type: 'THIRD_PARTY_NOTICES', title: 'Third-party licenses' },
] as const satisfies readonly { path: string; type: LegalType; title: string }[];

export function termsLink(version: { version: string; locale: string }) {
  const query = new URLSearchParams({ version: version.version, locale: version.locale });
  return '/terms/?' + query.toString();
}
