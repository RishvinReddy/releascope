import React from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const JournalHero: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToFeatured = () => {
    const el = document.getElementById('featured-publication');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="jn-hero" aria-labelledby="journal-hero-title">
      <div className="jn-container">
        <div className="jn-eyebrow">JOURNAL / PUBLICATIONS</div>
        <h1 id="journal-hero-title" className="jn-hero-title">
          Ideas, engineering &amp; progress.
        </h1>
        <p className="jn-hero-lead">
          Explore product announcements, engineering insights, technical articles and the development stories behind Releascope.
        </p>
        <div className="jn-hero-actions">
          <button type="button" className="jn-btn-primary" onClick={scrollToFeatured}>
            <span>Featured Publication</span>
            <ArrowDown size={14} aria-hidden="true" />
          </button>
          <button type="button" className="jn-btn-secondary" onClick={() => navigate('/app')}>
            <span>Open Releascope Workspace</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
