import React from 'react';
import type { Publication, PublicationCategory } from './journal.data';
import { PublicationCard } from './PublicationCard';

export interface PublicationFeedProps {
  publications: Publication[];
  selectedCategory: PublicationCategory;
  onResetFilter: () => void;
}

export const PublicationFeed: React.FC<PublicationFeedProps> = ({
  publications,
  selectedCategory,
  onResetFilter
}) => {
  if (publications.length === 0) {
    return (
      <div className="jn-empty-state" role="status">
        <h3>No publications in {selectedCategory} yet</h3>
        <p>
          Only verified publications are listed here. Check back as new engineering articles and product updates are published.
        </p>
        <button type="button" className="jn-btn-secondary" onClick={onResetFilter}>
          Show All Publications
        </button>
      </div>
    );
  }

  return (
    <div className="jn-feed-grid">
      {publications.map((pub) => (
        <PublicationCard key={pub.id} publication={pub} />
      ))}
    </div>
  );
};
