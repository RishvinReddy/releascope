import React from 'react';
import { ENGINEERING_STORY_TOPICS } from './journal.data';

export const EngineeringStories: React.FC = () => {
  return (
    <section className="jn-section" aria-labelledby="engineering-stories-heading">
      <div className="jn-container">
        <div className="jn-eyebrow">ENGINEERING STORIES · EDITORIAL QUEUE</div>
        <h2 id="engineering-stories-heading" className="jn-section-title">
          Architecture &amp; technical deep dives
        </h2>
        <p className="jn-section-desc">
          Planned engineering notes covering Releascope&apos;s diagnostic engine, directional diff grounding, and release assurance invariants.
        </p>

        <div className="jn-stories-grid">
          {ENGINEERING_STORY_TOPICS.map((topic) => (
            <article key={topic.id} className="jn-story-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="jn-badge jn-badge-neutral">{topic.domain}</span>
                <span className="jn-mono" style={{ fontSize: 11, color: '#526077' }}>
                  {topic.status}
                </span>
              </div>
              <h3 className="jn-story-title">{topic.title}</h3>
              <p className="jn-story-summary">{topic.summary}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
