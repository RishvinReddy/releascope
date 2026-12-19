import React, { useState, useMemo } from 'react';
import { LandingNavbar } from '../landing/LandingNavbar';
import { LandingFooter } from '../landing/LandingFooter';
import { JournalHero } from './JournalHero';
import { FeaturedPublication } from './FeaturedPublication';
import { PublicationFilters } from './PublicationFilters';
import { PublicationFeed } from './PublicationFeed';
import { EngineeringStories } from './EngineeringStories';
import { PUBLICATIONS, type PublicationCategory } from './journal.data';
import '../landing/landing.css';
import './journal.css';

export const JournalPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<PublicationCategory>('All Publications');

  const featuredPublication = PUBLICATIONS.find((p) => p.featured) || PUBLICATIONS[0];

  const filteredPublications = useMemo(() => {
    if (selectedCategory === 'All Publications') {
      return PUBLICATIONS;
    }
    return PUBLICATIONS.filter((pub) => pub.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="jn-page">
      <LandingNavbar />

      <main>
        <JournalHero />

        {featuredPublication && <FeaturedPublication publication={featuredPublication} />}

        <section className="jn-section" aria-labelledby="publications-archive-heading">
          <div className="jn-container">
            <div className="jn-eyebrow">EXPLORE PUBLICATIONS</div>
            <h2 id="publications-archive-heading" className="jn-section-title">
              Verified publications &amp; announcements
            </h2>
            <p className="jn-section-desc">
              Filter by topic to explore LinkedIn updates, engineering write-ups, and release announcements.
            </p>

            <PublicationFilters
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />

            <PublicationFeed
              publications={filteredPublications}
              selectedCategory={selectedCategory}
              onResetFilter={() => setSelectedCategory('All Publications')}
            />
          </div>
        </section>

        <EngineeringStories />
      </main>

      <LandingFooter />
    </div>
  );
};
