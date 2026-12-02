import { useEffect, useState } from 'react';
import { getLegalMode, readLegal } from './api';
import { DRAFT_PREVIEW, type LegalDocument, type LegalMode, type LegalType } from './types';

export function useLegalMode() {
  const [mode, setMode] = useState<LegalMode | null>(null);
  useEffect(() => {
    let current = true;
    void getLegalMode().then(value => { if (current) setMode(value); });
    return () => { current = false; };
  }, []);
  return mode;
}

export function useLegalDocument(type: LegalType, locale: string, version?: string, enabled = true) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; document?: LegalDocument; error?: boolean }>();
  const key = JSON.stringify([type, locale, version, revision]);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    void readLegal(type, locale, version).then(
      document => { if (current) setResult({ key, document }); },
      () => { if (current) setResult({ key, error: true }); },
    );
    return () => { current = false; };
  }, [type, locale, version, enabled, key]);
  const matching = enabled && result?.key === key ? result : undefined;
  return { document: matching?.document, error: matching?.error, retry: () => setRevision(value => value + 1) };
}

export function useLegalLinks() {
  const mode = useLegalMode();
  return DRAFT_PREVIEW || mode !== null;
}
