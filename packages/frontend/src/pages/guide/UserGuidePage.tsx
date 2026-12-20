import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Menu,
  X,
  ExternalLink,
  ShieldCheck,
  Code2,
  Wrench,
  ChevronDown,
  ChevronRight,
  Hash
} from 'lucide-react';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { useRouter } from '../../router/Router';
import {
  GUIDE_ARTICLES,
  GUIDE_CATEGORIES,
  getGuideArticleBySlug,
  searchGuideWithContext
} from '../../data/documentation/guideIndex';
import type { GuideArticle, GuideCategory } from '../../data/documentation/guideTypes';
import {
  CodeBlock,
  Callout,
  StepList,
  ParameterTable,
  MermaidDiagram,
  ApiEndpoint,
  ArticleMetadata,
  RelatedArticles
} from '../../components/documentation/DocComponents';
import { applyRouteSeo } from '../../seo/seoUtils';
import { buildTechArticleStructuredData, getCanonicalUrl } from '../../seo/structuredData';
import '../../components/landing/landing.css';
import './guide.css';

export interface UserGuidePageProps {
  slug?: string;
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="doc-search-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const UserGuidePage: React.FC<UserGuidePageProps> = ({ slug }) => {
  const { navigate } = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocusIdx, setSearchFocusIdx] = useState(-1);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  const activeArticle: GuideArticle | null = slug ? getGuideArticleBySlug(slug) || null : null;

  useEffect(() => {
    window.scrollTo(0, 0);
    setReadProgress(0);
    if (activeArticle) {
      const path = `/guide/${activeArticle.slug}`;
      applyRouteSeo({
        title: `${activeArticle.title} — Releascope Documentation`,
        description: activeArticle.summary,
        path,
        ogType: 'article',
        keywords: activeArticle.keywords,
        jsonLd: buildTechArticleStructuredData({
          title: activeArticle.title,
          description: activeArticle.summary,
          canonicalUrl: getCanonicalUrl(path),
          dateModified: activeArticle.lastReviewed,
          breadcrumbs: [
            { name: 'Releascope', item: getCanonicalUrl('/') },
            { name: 'Documentation', item: getCanonicalUrl('/guide') },
            { name: activeArticle.title, item: getCanonicalUrl(path) }
          ]
        })
      });
    } else {
      applyRouteSeo({
        title: 'Releascope Documentation Centre — User & Developer Guide',
        description:
          '22-chapter User & Developer Documentation for Releascope: GitHub integration, 47-rule CI diagnostics, Code Studio, Local AI Model Hub, API reference, and security boundaries.',
        path: '/guide',
        keywords: [
          'Releascope documentation',
          'CI/CD user guide',
          'Ollama model management guide',
          'Releascope API reference'
        ]
      });
    }
  }, [activeArticle]);

  useEffect(() => {
    const onScroll = () => {
      const docEl = document.documentElement;
      const total = docEl.scrollHeight - docEl.clientHeight;
      if (total <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100))));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const searchResults = useMemo(() => searchGuideWithContext(searchQuery), [searchQuery]);
  const filteredArticles = useMemo(() => searchResults.map((r) => r.article), [searchResults]);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const openArticle = (targetSlug: string, sectionId?: string) => {
    setMobileNavOpen(false);
    setSearchFocusIdx(-1);
    navigate(`/guide/${targetSlug}`);
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const toggleCategory = (cat: GuideCategory) => {
    setCollapsedCats((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchQuery.trim() || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchFocusIdx((i) => Math.min(searchResults.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchFocusIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && searchFocusIdx >= 0) {
      e.preventDefault();
      const hit = searchResults[searchFocusIdx];
      if (hit) {
        openArticle(hit.article.slug, hit.matchedSectionId);
      }
    } else if (e.key === 'Escape') {
      setSearchQuery('');
      setSearchFocusIdx(-1);
    }
  };

  const currentIndex = activeArticle
    ? GUIDE_ARTICLES.findIndex((a) => a.slug === activeArticle.slug)
    : -1;
  const prevArticle = currentIndex > 0 ? GUIDE_ARTICLES[currentIndex - 1] : null;
  const nextArticle =
    currentIndex >= 0 && currentIndex < GUIDE_ARTICLES.length - 1
      ? GUIDE_ARTICLES[currentIndex + 1]
      : null;

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    return activeArticle.relatedSlugs
      .map((s) => getGuideArticleBySlug(s))
      .filter((a): a is GuideArticle => Boolean(a));
  }, [activeArticle]);

  return (
    <div className="ug-root">
      <div className="doc-progress-bar" style={{ width: `${readProgress}%` }} aria-hidden="true" />
      <LandingNavbar />

      <div className="ug-layout">
        {/* Mobile Sidebar Toggle */}
        <div className="ug-mobile-bar">
          <button
            type="button"
            className="lp-btn-secondary"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X size={15} aria-hidden="true" /> : <Menu size={15} aria-hidden="true" />}
            <span>{mobileNavOpen ? 'Close Guide Menu' : 'Browse Documentation'}</span>
          </button>
          {activeArticle && (
            <button type="button" className="lp-btn-secondary" onClick={() => navigate('/guide')}>
              Docs Home
            </button>
          )}
        </div>

        {/* Left Hierarchical Navigation + Global Search */}
        <aside className={`ug-sidebar${mobileNavOpen ? ' open' : ''}`} aria-label="Documentation Navigation">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                navigate('/guide');
              }}
              className="doc-sidebar-home-btn"
            >
              <BookOpen size={15} color="#2563EB" aria-hidden="true" />
              <span>Documentation</span>
            </button>
            <span className="doc-chapter-count">{GUIDE_ARTICLES.length} chapters</span>
          </div>

          <div className="ug-search-wrap">
            <Search size={14} className="ug-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="ug-search-input"
              aria-label="Search documentation"
              placeholder="Search guides, APIs, errors..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocusIdx(-1);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {searchQuery.trim() && (
            <div className="doc-search-results" role="region" aria-label="Search results">
              {searchResults.length === 0 ? (
                <div className="doc-search-empty">
                  No chapters matched &ldquo;{searchQuery}&rdquo;. Try terms like <code>ollama</code>, <code>/api/health</code>, or <code>AES-256-GCM</code>.
                </div>
              ) : (
                searchResults.slice(0, 6).map((res, idx) => (
                  <button
                    key={res.article.slug}
                    type="button"
                    className={`doc-search-hit${idx === searchFocusIdx ? ' focused' : ''}`}
                    onClick={() => openArticle(res.article.slug, res.matchedSectionId)}
                  >
                    <div className="doc-search-hit-title">
                      {res.article.order} · {highlightMatch(res.article.title, searchQuery)}
                    </div>
                    {res.matchedSectionHeading && (
                      <div className="doc-search-hit-sec">§ {res.matchedSectionHeading}</div>
                    )}
                    <div className="doc-search-hit-snippet">
                      {highlightMatch(res.snippet.slice(0, 110), searchQuery)}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {filteredArticles.length === 0 && !searchQuery.trim() ? (
            <div style={{ fontSize: 13, color: '#526077', padding: '6px 2px' }}>
              No documentation chapters available.
            </div>
          ) : (
            GUIDE_CATEGORIES.map((category) => {
              const items = filteredArticles.filter((a) => a.category === category);
              if (items.length === 0) return null;
              const isCollapsed = Boolean(collapsedCats[category]) && !searchQuery.trim();
              return (
                <div key={category} className="doc-nav-group">
                  <button
                    type="button"
                    className="doc-cat-toggle"
                    onClick={() => toggleCategory(category)}
                    aria-expanded={!isCollapsed}
                  >
                    <span className="ug-cat-title" style={{ margin: 0 }}>{category}</span>
                    {isCollapsed ? (
                      <ChevronRight size={13} color="#526077" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={13} color="#526077" aria-hidden="true" />
                    )}
                  </button>
                  {!isCollapsed && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 6 }}>
                      {items.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          className={`ug-nav-btn${activeArticle?.slug === item.slug ? ' active' : ''}`}
                          onClick={() => openArticle(item.slug)}
                        >
                          <span className="ug-nav-order">{item.order}</span>
                          <span>{item.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </aside>

        {/* Main Content */}
        <main className="ug-main" id="guide-content">
          {!activeArticle ? (
            <div>
              <div className="ug-eyebrow">RELEASCOPE DOCUMENTATION CENTRE · /GUIDE</div>
              <h1 className="ug-title">Releascope User &amp; Developer Guide</h1>
              <p className="ug-lead">
                Everything you need to understand, configure, and operate Releascope. Written directly from verified repository routes, schemas, security controls, and local Ollama workflows.
              </p>

              <div className="ug-quick-grid">
                <button type="button" className="ug-quick-card" onClick={() => openArticle('getting-started')}>
                  <div className="doc-quick-kicker" style={{ color: '#2563EB' }}>
                    <BookOpen size={14} aria-hidden="true" />
                    <span>USER GUIDE · GETTING STARTED</span>
                  </div>
                  <div className="doc-quick-title">Installation &amp; Setup</div>
                  <div className="doc-quick-desc">
                    Monorepo build, .env configuration, SQLite WAL persistence, and startup verification.
                  </div>
                </button>

                <button type="button" className="ug-quick-card" onClick={() => openArticle('api-reference')}>
                  <div className="doc-quick-kicker" style={{ color: '#0F9F8A' }}>
                    <Code2 size={14} aria-hidden="true" />
                    <span>DEVELOPER DOCS · REST API</span>
                  </div>
                  <div className="doc-quick-title">API &amp; Architecture Reference</div>
                  <div className="doc-quick-desc">
                    Verified Express routes, request parameters, SQLite WAL schema, and system diagrams.
                  </div>
                </button>

                <button type="button" className="ug-quick-card" onClick={() => openArticle('security')}>
                  <div className="doc-quick-kicker" style={{ color: '#172033' }}>
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>SECURITY · THREAT MODEL</span>
                  </div>
                  <div className="doc-quick-title">Security &amp; Operational Boundaries</div>
                  <div className="doc-quick-desc">
                    AES-256-GCM Token Vault, secret redaction, SSRF loopback guards, and S3 / sandbox boundaries.
                  </div>
                </button>

                <button type="button" className="ug-quick-card" onClick={() => openArticle('troubleshooting')}>
                  <div className="doc-quick-kicker" style={{ color: '#B45309' }}>
                    <Wrench size={14} aria-hidden="true" />
                    <span>TROUBLESHOOTING · ERRORS</span>
                  </div>
                  <div className="doc-quick-title">Diagnostics &amp; Recovery</div>
                  <div className="doc-quick-desc">
                    Resolve OLLAMA_UNAVAILABLE, RATE_LIMITED, INVALID_OUTPUT, and capability mismatches.
                  </div>
                </button>
              </div>

              <div className="ug-section">
                <h2 className="ug-h2">Complete Documentation Catalogue</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {GUIDE_ARTICLES.map((art) => (
                    <button
                      key={art.slug}
                      type="button"
                      onClick={() => openArticle(art.slug)}
                      className="doc-index-row"
                    >
                      <div>
                        <div className="doc-index-meta">
                          {art.order} · {art.category.toUpperCase()} · {art.readingMinutes} MIN READ
                        </div>
                        <div className="doc-index-title">{art.title}</div>
                        <div className="doc-index-summary">{art.summary}</div>
                      </div>
                      <ArrowRight size={15} color="#526077" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <article>
              {/* Breadcrumb */}
              <div className="doc-breadcrumb">
                <button
                  type="button"
                  onClick={() => navigate('/guide')}
                  className="doc-breadcrumb-link"
                >
                  Documentation
                </button>
                <span>/</span>
                <span>{activeArticle.category}</span>
                <span>/</span>
                <span>{activeArticle.order}</span>
              </div>

              <div className="doc-article-header">
                <h1 className="ug-title">{activeArticle.title}</h1>
                <span className="doc-status-badge">{activeArticle.statusLabel}</span>
              </div>

              <ArticleMetadata article={activeArticle} />
              <p className="ug-lead">{activeArticle.summary}</p>

              {activeArticle.appRoute && (
                <div style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className="lp-btn-primary"
                    onClick={() => navigate(activeArticle.appRoute!)}
                  >
                    <span>{activeArticle.appRouteLabel || 'Open in Releascope'}</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </button>
                </div>
              )}

              {activeArticle.prerequisites.length > 0 && (
                <div className="ug-callout">
                  <div className="ug-callout-head">
                    <span>PREREQUISITES</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5, color: '#263144' }}>
                    {activeArticle.prerequisites.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeArticle.sections.map((sec) => (
                <section key={sec.id} id={sec.id} className="ug-section">
                  <h2 className="ug-h2 doc-anchor-heading">
                    <span>{sec.heading}</span>
                    <a
                      href={`#${sec.id}`}
                      className="doc-anchor-link"
                      aria-label={`Direct link to ${sec.heading}`}
                    >
                      <Hash size={14} aria-hidden="true" />
                    </a>
                  </h2>

                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx} className="ug-p">{p}</p>
                  ))}

                  {sec.bullets && (
                    <ul className="doc-bullets">
                      {sec.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}

                  {sec.steps && <StepList steps={sec.steps} />}

                  {sec.table && <ParameterTable table={sec.table} />}

                  {sec.diagram && (
                    <MermaidDiagram
                      diagram={sec.diagram}
                      copyKey={`${sec.id}-diagram`}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                    />
                  )}

                  {sec.endpoints &&
                    sec.endpoints.map((ep, epIdx) => (
                      <ApiEndpoint
                        key={`${ep.method}-${ep.path}-${epIdx}`}
                        endpoint={ep}
                        copyKey={`${sec.id}-ep-${epIdx}`}
                        copiedKey={copiedKey}
                        onCopy={handleCopy}
                      />
                    ))}

                  {sec.code && (
                    <CodeBlock
                      snippet={sec.code}
                      copyKey={`${sec.id}-code`}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                    />
                  )}

                  {sec.callout && <Callout callout={sec.callout} />}
                </section>
              ))}

              {activeArticle.commonErrors && activeArticle.commonErrors.length > 0 && (
                <section id="common-errors" className="ug-section">
                  <h2 className="ug-h2">Common Errors &amp; Resolution</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {activeArticle.commonErrors.map((err) => (
                      <div key={err.code} className="doc-error-card">
                        <div className="doc-error-code">{err.code}</div>
                        {err.symptoms && (
                          <div className="doc-error-row">
                            <strong>Symptoms:</strong> {err.symptoms}
                          </div>
                        )}
                        <div className="doc-error-row">
                          <strong>Cause:</strong> {err.cause}
                        </div>
                        <div className="doc-error-fix">
                          <strong>Resolution:</strong> {err.fix}
                        </div>
                        {err.verification && (
                          <div className="doc-error-row">
                            <strong>Verification:</strong> {err.verification}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <RelatedArticles articles={relatedArticles} onSelect={(s) => openArticle(s)} />

              {/* Previous / Next Navigation */}
              <div className="ug-pager">
                {prevArticle ? (
                  <button type="button" className="lp-btn-secondary" onClick={() => openArticle(prevArticle.slug)}>
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>{prevArticle.order}. {prevArticle.title}</span>
                  </button>
                ) : (
                  <span />
                )}
                {nextArticle && (
                  <button type="button" className="lp-btn-primary" onClick={() => openArticle(nextArticle.slug)}>
                    <span>{nextArticle.order}. {nextArticle.title}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          )}
        </main>

        {/* Right On-This-Page Table of Contents */}
        <aside className="ug-toc" aria-label="On This Page">
          <div className="ug-toc-title">ON THIS PAGE</div>
          {activeArticle ? (
            <nav>
              {activeArticle.sections.map((s) => (
                <a key={s.id} href={`#${s.id}`} className="ug-toc-link">
                  {s.heading}
                </a>
              ))}
              {activeArticle.commonErrors && activeArticle.commonErrors.length > 0 && (
                <a href="#common-errors" className="ug-toc-link">
                  Common Errors &amp; Resolution
                </a>
              )}
            </nav>
          ) : (
            <div style={{ fontSize: 13, color: '#526077' }}>
              Select a documentation chapter to view section anchors.
            </div>
          )}
        </aside>
      </div>

      <LandingFooter />
    </div>
  );
};
