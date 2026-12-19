import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { Publication } from './journal.data';
import { LinkedInEmbed } from './LinkedInEmbed';

export interface FeaturedPublicationProps {
  publication: Publication;
}

export const FeaturedPublication: React.FC<FeaturedPublicationProps> = ({ publication }) => {
  return (
    <section id="featured-publication" className="jn-section" aria-labelledby="featured-pub-heading">
      <div className="jn-container">
        <div className="jn-eyebrow">FEATURED PUBLICATION</div>
        <div className="jn-featured-grid">
          <div className="jn-featured-meta-card">
            <span className="jn-badge jn-badge-teal">LinkedIn Publication</span>
            <h2 id="featured-pub-heading" className="jn-featured-heading">
              {publication.title}
            </h2>
            <p className="jn-featured-copy">
              {publication.description}
            </p>

            <div className="jn-meta-list">
              <div className="jn-meta-row">
                <span className="jn-meta-key">SOURCE</span>
                <span>LinkedIn</span>
              </div>
              <div className="jn-meta-row">
                <span className="jn-meta-key">CATEGORY</span>
                <span>{publication.category}</span>
              </div>
              <div className="jn-meta-row">
                <span className="jn-meta-key">FORMAT</span>
                <span>Embedded Original Post</span>
              </div>
              {publication.author && (
                <div className="jn-meta-row">
                  <span className="jn-meta-key">AUTHOR</span>
                  <span>{publication.author}</span>
                </div>
              )}
              {publication.publishedAt && (
                <div className="jn-meta-row">
                  <span className="jn-meta-key">PUBLISHED</span>
                  <span>{publication.publishedAt}</span>
                </div>
              )}
            </div>

            <a
              href={publication.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="jn-btn-primary"
            >
              <span>View original post on LinkedIn</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>

          <LinkedInEmbed
            embedUrl={publication.embedUrl || publication.sourceUrl}
            sourceUrl={publication.sourceUrl}
            title="Featured Releascope LinkedIn publication"
          />
        </div>
      </div>
    </section>
  );
};
