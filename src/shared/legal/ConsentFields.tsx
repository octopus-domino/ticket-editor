import { useId } from 'react';
import { useLocale } from '@/shared/i18n';
import { Link } from 'react-router-dom';
import { useLegalCopy } from './copy';
import { termsLink } from './routes';
import type { LegalVersion } from './types';
import './legal.css';

export function ConsentFields({ version, checked, onChange, preview = false }: {
  version: Pick<LegalVersion, 'version' | 'locale'>;
  preview?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const copy = useLegalCopy();
  const id = useId();
  const locale = useLocale();
  const language = new Intl.DisplayNames([locale], { type: 'language' }).of(version.locale);
  const [before, after] = copy.Consent.split('{terms}');
  return <div className="legal-consent">
    <label htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      <span>
        {before}<Link to={preview ? "/terms/" : termsLink(version)} target="_blank" rel="noopener noreferrer">{copy['Combined terms']}</Link>{after}
      </span>
    </label>
    <small>{copy.Edition} {version.version} · {copy.Language}: {language}</small>
    <Link to="/privacy/" target="_blank" rel="noopener noreferrer">{copy['Privacy policy']}</Link>
  </div>;
}
