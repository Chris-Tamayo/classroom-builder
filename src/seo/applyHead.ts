import { RouteMeta, canonicalUrl, SITE_NAME, OG_IMAGE } from './routes';

const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertCanonical = (href: string) => {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
};

/** Escape "<" so page copy can never close the script tag early. */
const safeJson = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

/**
 * Writes the title, description, canonical, Open Graph, Twitter and JSON-LD for a route into <head>.
 * The static HTML written at build time (scripts/postbuild-seo.mjs) already contains the same tags,
 * so this only keeps them correct during client-side navigation.
 */
export function applyHead(route: RouteMeta): () => void {
  const url = canonicalUrl(route.path);
  document.title = route.title;
  upsertMeta('name', 'description', route.description);
  upsertCanonical(url);

  upsertMeta('property', 'og:type', route.type);
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', route.title);
  upsertMeta('property', 'og:description', route.description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', OG_IMAGE);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', route.title);
  upsertMeta('name', 'twitter:description', route.description);
  upsertMeta('name', 'twitter:image', OG_IMAGE);

  // Replace any JSON-LD from the static HTML or the previous route.
  document.head.querySelectorAll('script[data-seo]').forEach((n) => n.remove());
  const added: HTMLScriptElement[] = route.jsonLd.map((obj) => {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.setAttribute('data-seo', '1');
    s.textContent = safeJson(obj);
    document.head.appendChild(s);
    return s;
  });

  return () => added.forEach((s) => s.remove());
}
