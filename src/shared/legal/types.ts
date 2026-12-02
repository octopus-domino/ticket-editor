export type LegalMode = 'PUBLISHED' | 'ACCEPTANCE_REQUIRED';
export type LegalType = 'TERMS_OF_USE' | 'LICENSING_POLICY' | 'PRIVACY_POLICY'
  | 'SOFTWARE_LICENSE' | 'COMMERCIAL_TERMS' | 'THIRD_PARTY_NOTICES';

export interface Presentation {
  id: string;
  locale: string;
  contentHash: string;
}

export interface LegalVersion extends Presentation {
  type: LegalType;
  version: string;
  effectiveAt: string;
  publishedAt: string;
  requiresAcceptance: boolean;
}

export interface LegalDocument {
  version: LegalVersion;
  content: string;
}

export interface LegalAcceptance {
  version: LegalVersion;
  acceptedAt: string;
  channel: 'EMAIL_REGISTRATION' | 'OAUTH_REGISTRATION' | 'ACCOUNT';
}

export interface AccountLegalStatus {
  current: LegalVersion | null;
  acceptance: LegalAcceptance | null;
}

export const DRAFT_PREVIEW = import.meta.env.DEV && import.meta.env.VITE_LEGAL_DRAFT_PREVIEW === 'true';
