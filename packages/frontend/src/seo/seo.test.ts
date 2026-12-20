import { describe, it, expect, beforeEach } from 'vitest';
import { applyRouteSeo } from './seoUtils';
import { getKeywordsForCluster, KEYWORD_CLUSTERS } from './keywords';
import {
  buildLandingStructuredData,
  buildTechArticleStructuredData,
  buildFaqStructuredData,
  getCanonicalUrl
} from './structuredData';

describe('Releascope Centralized SEO Module', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.title = '';
  });

  it('provides non-empty curated keyword clusters without duplicating entries', () => {
    expect(KEYWORD_CLUSTERS.length).toBeGreaterThanOrEqual(5);
    const merged = getKeywordsForCluster(['brand-and-core', 'github-cicd', 'local-ai-devops']);
    expect(merged).toContain('Releascope');
    expect(merged).toContain('GitHub Actions monitoring');
    expect(merged).toContain('Local AI Model Hub');
    expect(new Set(merged).size).toBe(merged.length);
  });

  it('applies title, description, canonical, Open Graph, Twitter, robots, and JSON-LD', () => {
    const canonical = getCanonicalUrl('/guide/getting-started');
    applyRouteSeo({
      title: 'Getting Started — Releascope Documentation',
      description: 'Install and configure Releascope locally.',
      path: '/guide/getting-started',
      keywords: ['Releascope', 'getting started'],
      ogType: 'article',
      jsonLd: buildTechArticleStructuredData({
        title: 'Getting Started',
        description: 'Install and configure Releascope locally.',
        canonicalUrl: canonical,
        dateModified: '2026-12-20',
        breadcrumbs: [
          { name: 'Releascope', item: getCanonicalUrl('/') },
          { name: 'Documentation', item: getCanonicalUrl('/guide') }
        ]
      })
    });

    expect(document.title).toBe('Getting Started — Releascope Documentation');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Install and configure Releascope locally.'
    );
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(canonical);
    expect(document.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('article');
    expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image');

    const jsonLdEl = document.getElementById('releascope-jsonld');
    expect(jsonLdEl).not.toBeNull();
    const parsed = JSON.parse(jsonLdEl!.textContent || '{}');
    expect(parsed['@context']).toBe('https://schema.org');
    expect(Array.isArray(parsed['@graph'])).toBe(true);
  });

  it('builds valid landing and FAQ structured data and supports noindex on private routes', () => {
    const landingLd = buildLandingStructuredData('https://frontend-git-main-rishvin-reddys-projects.vercel.app/');
    expect(landingLd['@context']).toBe('https://schema.org');

    const faqLd = buildFaqStructuredData([
      { question: 'What is Releascope?', answer: 'Software Delivery Intelligence & Release Assurance.' }
    ]);
    expect(faqLd['@type']).toBe('FAQPage');

    applyRouteSeo({
      title: 'Releascope Console',
      description: 'Internal workspace',
      path: '/app',
      robots: 'noindex, nofollow'
    });
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
