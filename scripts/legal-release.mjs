import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';

const maxBytes = 200_000;
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const reserved = /\{\{|<!--|\r|\ufeff|\0|Проект — не вступил в силу|Draft — not in force/u;
const contact = /^[^@\s{}<>]+@[^@\s{}<>]+\.[^@\s{}<>]+$/u;
const locale = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/u;
const version = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,39}$/u;
const id = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

function instant(value) {
  if (typeof value !== 'string' || !/(?:Z|[+-]\d\d:\d\d)$/u.test(value))
    throw new Error('Legal publication timestamps require a timezone');
  const date = Date.parse(value);
  if (!Number.isFinite(date)) throw new Error('Invalid legal publication timestamp');
  return date;
}

export async function publishedLegalPages(routes, path = process.env.CODOC_LEGAL_RELEASE_MANIFEST, now = Date.now()) {
  if (!path) return [];
  const manifestPath = await realpath(path);
  const root = dirname(manifestPath);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.product !== 'CODOC' || manifest.status !== 'APPROVED'
    || typeof manifest.approvalReference !== 'string'
    || !manifest.approvalReference.trim() || reserved.test(manifest.approvalReference)
    || manifest.approvalReference.length > 200 || !Array.isArray(manifest.documents) || !manifest.documents.length)
    throw new Error('Approved CoDoc legal release manifest required');

  const { rightsholder, serviceOperator, dataController } = manifest.roles ?? {};
  if (typeof rightsholder !== 'string' || !rightsholder.trim() || reserved.test(rightsholder)
    || rightsholder !== serviceOperator || rightsholder !== dataController
    || typeof manifest.contactEmail !== 'string' || !contact.test(manifest.contactEmail))
    throw new Error('Confirmed matching CoDoc roles and one official contact are required');

  const unique = new Set();
  const ids = new Set();
  const editions = new Map();
  const types = new Set([...routes.map(route => route.type), 'SOFTWARE_LICENSE']);
  const documents = await Promise.all(manifest.documents.map(async item => {
    const key = [item.type, item.version, item.locale].join('/');
    if (!types.has(item.type) || !locale.test(item.locale) || !version.test(item.version)
      || !id.test(item.id) || unique.has(key) || ids.has(item.id.toLowerCase())
      || !Number.isSafeInteger(item.byteLength) || item.byteLength <= 0
      || typeof item.requiresAcceptance !== 'boolean'
      || (item.requiresAcceptance && item.type !== 'TERMS_OF_USE'))
      throw new Error('Invalid or duplicate legal edition metadata');
    unique.add(key);
    ids.add(item.id.toLowerCase());
    const published = instant(item.publishedAt);
    const effective = instant(item.effectiveAt);
    if (published > effective) throw new Error('Effective date precedes legal publication');
    const edition = `${item.type}/${item.version}`;
    const settings = `${effective}/${item.requiresAcceptance}`;
    if (editions.has(edition) && editions.get(edition) !== settings)
      throw new Error('Translations of a legal edition differ in effective date or acceptance requirement');
    editions.set(edition, settings);
    const file = await realpath(resolve(root, item.file));
    const fromRoot = relative(root, file);
    if (isAbsolute(fromRoot) || /^\.\.(?:[\\/]|$)/u.test(fromRoot))
      throw new Error('Legal artifact must be inside the release directory');
    const bytes = await readFile(file);
    const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    if (!content.trim() || !content.endsWith('\n') || bytes.length !== item.byteLength || bytes.length > maxBytes
      || content.endsWith('\n\n') || reserved.test(content) || hash(bytes) !== item.sha256)
      throw new Error('Draft, noncanonical or mismatched legal artifact');
    const title = content.split('\n')[0]?.match(/^# (\S.*)$/u)?.[1];
    if (!title) throw new Error('Legal document needs an H1 title');
    return { document: { version: {
      id: item.id, type: item.type, version: item.version, locale: item.locale, contentHash: item.sha256,
      effectiveAt: item.effectiveAt, publishedAt: item.publishedAt, requiresAcceptance: item.requiresAcceptance,
    }, content }, effective, published, title };
  }));

  return routes.flatMap(route => {
    const current = documents.filter(item => item.document.version.type === route.type
      && item.published <= now && item.effective <= now)
      .sort((a, b) => b.effective - a.effective || (a.document.version.version < b.document.version.version ? 1 :
        a.document.version.version > b.document.version.version ? -1 : 0));
    if (!current.length) return [];
    const latest = current[0];
    const translations = current.filter(item => item.effective === latest.effective
      && item.document.version.version === latest.document.version.version)
      .sort((a, b) => a.document.version.locale.localeCompare(b.document.version.locale));
    const defaultPage = translations.find(item => item.document.version.locale === 'ru') ?? translations[0];
    const alternatives = Object.fromEntries(translations.map(item => [
      item.document.version.locale, item === defaultPage ? route.path : route.path + item.document.version.locale + '/',
    ]));
    return translations.map(item => ({
      path: alternatives[item.document.version.locale],
      alternatives: { ...alternatives, 'x-default': route.path },
      document: item.document,
      title: item.title + ' — CoDoc',
      description: `${item.title} · CoDoc · ${item.document.version.locale}`,
    }));
  });
}
