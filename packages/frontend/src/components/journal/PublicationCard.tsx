import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { Publication } from './journal.data';

export interface PublicationCardProps {
  publication: Publication;
}

export const PublicationCard: React.FC<PublicationCardProps> = ({ publication }) => {
  return (
    <article className="jn-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span className="jn-badge jn-badge-blue">{publication.category}</span>
        <span className="jn-badge jn-badge-neutral">{publication.type}</span>
      </div>

      {publication.coverImage && (
        <img
          src={publication.coverImage}
          alt={publication.title}
          style={{ width: '100%', borderRadius: 6, objectFit: 'cover', maxHeight: 180 }}
        />
      )}

      <h3 className="jn-card-title">{publication.title}</h3>
      <p className="jn-card-desc">{publication.description}</p>

      <div className="jn-card-footer">
        <span style={{ color: '#526077' }}>
          {publication.publishedAt || publication.author || 'Verified external source'}
        </span>
        <a
          href={publication.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="jn-link-inline"
        >
          <span>Open</span>
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
};
