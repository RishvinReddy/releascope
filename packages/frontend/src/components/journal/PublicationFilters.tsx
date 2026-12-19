import React from 'react';
import { PUBLICATION_CATEGORIES, type PublicationCategory } from './journal.data';

export interface PublicationFiltersProps {
  selectedCategory: PublicationCategory;
  onSelectCategory: (category: PublicationCategory) => void;
}

export const PublicationFilters: React.FC<PublicationFiltersProps> = ({
  selectedCategory,
  onSelectCategory
}) => {
  return (
    <div className="jn-filters-bar" role="group" aria-label="Filter publications by category">
      {PUBLICATION_CATEGORIES.map((category) => {
        const isActive = selectedCategory === category;
        return (
          <button
            key={category}
            type="button"
            className={`jn-filter-btn${isActive ? ' active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onSelectCategory(category)}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
};
