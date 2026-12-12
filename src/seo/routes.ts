import data from './routes.json';

export interface RouteMeta {
  path: string;
  label: string;
  type: 'website' | 'article';
  title: string;
  description: string;
  h1: string;
  summary: string;
  priority: number;
  changefreq: string;
  lastmod?: string;
  jsonLd: Record<string, unknown>[];
}

export const SITE_URL: string = data.site;
export const SITE_NAME: string = data.siteName;
export const OG_IMAGE: string = data.ogImage;
export const routes = data.routes as unknown as RouteMeta[];
export const redirects = data.redirects as { from: string; to: string }[];

export const getRoute = (path: string): RouteMeta | undefined =>
  routes.find((r) => r.path === path);

/** Absolute canonical URL. The homepage keeps its trailing slash, every other page has none. */
export const canonicalUrl = (path: string): string => SITE_URL + (path === '/' ? '/' : path);
