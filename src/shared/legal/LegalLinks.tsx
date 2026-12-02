import { Link } from 'react-router-dom';
import { useLegalLinks } from './hooks';
import { LEGAL_ROUTES } from './routes';
import { useLegalCopy } from './copy';
import './legal.css';

export function LegalLinks() {
  const visible = useLegalLinks();
  const copy = useLegalCopy();
  if (!visible) return null;
  return <nav className="legal-links" aria-label={copy.Licensing}>
    {LEGAL_ROUTES.map(route => <Link key={route.type} to={route.path}>{copy[route.title]}</Link>)}
  </nav>;
}
