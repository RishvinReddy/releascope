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
    const landingLd = buildLandingStructuredData('https://releascope.vercel.app/');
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

import { TEAM_MEMBERS } from '../data/teamMembers';
import {
  getVerifiedSameAsUrls,
  getMemberKeywords,
  buildPersonStructuredData,
  buildTeamDirectoryStructuredData
} from './identities';

describe('Build Bros & Individual Identity SEO', () => {
  it('generates valid Person JSON-LD and verified sameAs links for all 4 members', () => {
    expect(TEAM_MEMBERS).toHaveLength(4);

    for (const member of TEAM_MEMBERS) {
      const sameAs = getVerifiedSameAsUrls(member);
      expect(sameAs.every((u) => u.startsWith('https://'))).toBe(true);
      expect(sameAs.some((u) => u.includes('github.com/'))).toBe(true);

      const keywords = getMemberKeywords(member);
      expect(keywords).toContain(member.name);
      expect(keywords).toContain(member.handle);

      const canonical = getCanonicalUrl(`/team/${member.slug}`);
      const personLd = buildPersonStructuredData(member, canonical);
      expect(personLd['@context']).toBe('https://schema.org');
      const graph = personLd['@graph'] as Array<Record<string, unknown>>;
      expect(graph.some((node) => node['@type'] === 'Person' && node['name'] === member.name)).toBe(true);
    }
  });

  it('builds Team Directory JSON-LD connecting all 4 Build Bros members', () => {
    const teamLd = buildTeamDirectoryStructuredData(getCanonicalUrl('/team'));
    const graph = teamLd['@graph'] as Array<Record<string, unknown>>;
    const people = graph.filter((node) => node['@type'] === 'Person');
    expect(people).toHaveLength(4);
  });
});
