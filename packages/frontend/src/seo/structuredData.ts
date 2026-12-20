export const VERIFIED_PRODUCTION_ORIGIN =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SITE_URL) ||
  'https://frontend-git-main-rishvin-reddys-projects.vercel.app';

export function getCanonicalUrl(routePath: string): string {
  const clean = routePath === '/' ? '/' : routePath.replace(/\/+$/, '');
  const origin =
    typeof window !== 'undefined' &&
    window.location.origin &&
    !window.location.origin.includes('localhost') &&
    !window.location.origin.includes('127.0.0.1')
      ? window.location.origin
      : VERIFIED_PRODUCTION_ORIGIN;
  return `${origin.replace(/\/+$/, '')}${clean}`;
}

export function buildLandingStructuredData(canonicalUrl: string): Record<string, unknown> {
  const baseOrigin = canonicalUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseOrigin}/#organization`,
        name: 'Build Bros — Releascope',
        url: baseOrigin,
        logo: `${baseOrigin}/logo-icon.png`,
        sameAs: ['https://github.com/RishvinReddy/releascope']
      },
      {
        '@type': 'WebSite',
        '@id': `${baseOrigin}/#website`,
        url: baseOrigin,
        name: 'Releascope',
        description:
          'Software Delivery Intelligence & Release Assurance platform for GitHub Actions monitoring, deterministic diagnostics, and local Ollama AI investigation.',
        publisher: { '@id': `${baseOrigin}/#organization` }
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${baseOrigin}/#software`,
        name: 'Releascope',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Linux, macOS, Windows',
        url: baseOrigin,
        image: `${baseOrigin}/logo-horizontal.png`,
        description:
          'Monitor GitHub Actions workflows, diagnose CI/CD failures with 47 deterministic rules, inspect code in Code Studio, and run local Ollama AI investigations.',
        license: 'https://opensource.org/licenses/MIT',
        author: { '@id': `${baseOrigin}/#organization` }
      }
    ]
  };
}

export function buildTechArticleStructuredData(params: {
  title: string;
  description: string;
  canonicalUrl: string;
  dateModified: string;
  breadcrumbs: Array<{ name: string; item: string }>;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: params.title,
        description: params.description,
        url: params.canonicalUrl,
        dateModified: params.dateModified,
        author: {
          '@type': 'Organization',
          name: 'Build Bros'
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: params.breadcrumbs.map((b, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: b.name,
          item: b.item
        }))
      }
    ]
  };
}

export function buildFaqStructuredData(
  items: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer
      }
    }))
  };
}
