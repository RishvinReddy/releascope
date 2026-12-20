import type { GuideArticle, GuideCategory } from './guideTypes';
import { GUIDE_ARTICLES_PART_1 } from './guideArticles';
import { GUIDE_ARTICLES_PART_2 } from './guideArticlesPart2';
import { GUIDE_ARTICLES_DEV } from './guideArticlesDev';
import { GUIDE_ARTICLES_OPS } from './guideArticlesOps';

export const GUIDE_ARTICLES: GuideArticle[] = [
  ...GUIDE_ARTICLES_PART_1,
  ...GUIDE_ARTICLES_PART_2,
  ...GUIDE_ARTICLES_DEV,
  ...GUIDE_ARTICLES_OPS
];

export const GUIDE_CATEGORIES: GuideCategory[] = [
  'Overview & Foundations',
  'User Guide',
  'Developer Documentation',
  'Operations & Reference'
];

export interface GuideSearchResult {
  article: GuideArticle;
  score: number;
  matchedSectionId?: string;
  matchedSectionHeading?: string;
  snippet: string;
}

export function getGuideArticleBySlug(slug: string): GuideArticle | undefined {
  const clean = slug.replace(/^\/+|\/+$/g, '').toLowerCase();
  return GUIDE_ARTICLES.find((a) => a.slug === clean);
}

export function searchGuideArticles(query: string): GuideArticle[] {
  const q = query.trim().toLowerCase();
  if (!q) return GUIDE_ARTICLES;
  return searchGuideWithContext(q).map((r) => r.article);
}

export function searchGuideWithContext(query: string): GuideSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return GUIDE_ARTICLES.map((article) => ({
      article,
      score: 1,
      snippet: article.summary
    }));
  }

  const results: GuideSearchResult[] = [];

  for (const article of GUIDE_ARTICLES) {
    let score = 0;
    let matchedSectionId: string | undefined;
    let matchedSectionHeading: string | undefined;
    let snippet = article.summary;

    if (article.title.toLowerCase().includes(q)) score += 10;
    if (article.summary.toLowerCase().includes(q)) score += 6;
    if (article.keywords.some((k) => k.toLowerCase().includes(q))) score += 5;

    for (const section of article.sections) {
      if (section.heading.toLowerCase().includes(q)) {
        score += 4;
        if (!matchedSectionId) {
          matchedSectionId = section.id;
          matchedSectionHeading = section.heading;
          snippet = section.paragraphs[0] || article.summary;
        }
      }
      const paraMatch = section.paragraphs.find((p) => p.toLowerCase().includes(q));
      if (paraMatch) {
        score += 3;
        if (!matchedSectionId) {
          matchedSectionId = section.id;
          matchedSectionHeading = section.heading;
          snippet = paraMatch;
        }
      }
      if (section.endpoints?.some((ep) => ep.path.toLowerCase().includes(q) || ep.summary.toLowerCase().includes(q))) {
        score += 5;
        if (!matchedSectionId) {
          matchedSectionId = section.id;
          matchedSectionHeading = section.heading;
          snippet = section.endpoints.find((ep) => ep.path.toLowerCase().includes(q))?.summary || article.summary;
        }
      }
      if (section.table?.rows.some((row) => row.some((cell) => cell.toLowerCase().includes(q)))) {
        score += 2;
        if (!matchedSectionId) {
          matchedSectionId = section.id;
          matchedSectionHeading = section.heading;
        }
      }
    }

    if (
      article.commonErrors?.some(
        (err) =>
          err.code.toLowerCase().includes(q) ||
          err.cause.toLowerCase().includes(q) ||
          err.fix.toLowerCase().includes(q)
      )
    ) {
      score += 5;
      const errMatch = article.commonErrors.find((e) => e.code.toLowerCase().includes(q));
      if (errMatch) {
        snippet = `${errMatch.code}: ${errMatch.fix}`;
      }
    }

    if (score > 0) {
      results.push({
        article,
        score,
        matchedSectionId,
        matchedSectionHeading,
        snippet
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
