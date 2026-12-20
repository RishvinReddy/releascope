import { getCanonicalUrl } from './structuredData';

export interface RouteSeoConfig {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  robots?: 'index, follow' | 'noindex, nofollow';
  ogType?: 'website' | 'article' | 'profile';
  ogImage?: string;
  googleSiteVerification?: string;
  jsonLd?: Record<string, unknown>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data?: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('releascope-jsonld');
  if (!data) {
    existing?.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'releascope-jsonld';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applyRouteSeo(config: RouteSeoConfig): void {
  if (typeof document === 'undefined') return;

  const canonical = getCanonicalUrl(config.path);
  const image = config.ogImage || '/logo-horizontal.png';

  document.title = config.title;
  upsertMeta('name', 'description', config.description);
  if (config.keywords && config.keywords.length > 0) {
    upsertMeta('name', 'keywords', config.keywords.join(', '));
  }
  upsertMeta('name', 'robots', config.robots || 'index, follow');
  if (config.googleSiteVerification) {
    upsertMeta('name', 'google-site-verification', config.googleSiteVerification);
  }
  upsertCanonical(canonical);

  // Open Graph
  upsertMeta('property', 'og:type', config.ogType || 'website');
  upsertMeta('property', 'og:site_name', 'Releascope');
  upsertMeta('property', 'og:locale', 'en_US');
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', config.description);
  upsertMeta('property', 'og:url', canonical);
  upsertMeta('property', 'og:image', image);

  // Twitter / X
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', config.description);
  upsertMeta('name', 'twitter:image', image);

  upsertJsonLd(config.jsonLd);
}
