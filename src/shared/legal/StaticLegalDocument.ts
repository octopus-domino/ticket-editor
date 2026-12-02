import type { LegalDocument } from './types';

export function staticLegalDocument(path: string): LegalDocument | undefined {
  const element = document.getElementById('codoc-approved-legal');
  const clean = (value: string) => value.replace(/\/+$/u, '');
  if (!element?.dataset.path || clean(element.dataset.path) !== clean(path) || !element.textContent) return;
  try { return JSON.parse(element.textContent) as LegalDocument; } catch { return; }
}
