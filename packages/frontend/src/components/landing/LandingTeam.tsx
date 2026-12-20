import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, GitBranch, ExternalLink, Globe } from 'lucide-react';
import { TEAM_MEMBERS } from '../../data/teamMembers';
import { useRouter } from '../../router/Router';
import { IceCrystalAccent } from './winter/WinterWonderlandKit';

export const LandingTeam: React.FC = () => {
  const { navigate } = useRouter();

  const handleMemberClick = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    e.preventDefault();
    navigate(`/team/${slug}`);
  };

  return (
    <section id="team" className="lp-section lp-section-white" aria-label="Product Team">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">THE PEOPLE BEHIND THE PRODUCT</div>
          <h2 className="lp-section-title">Built together. Shipped together.</h2>
          <p className="lp-section-subtitle">
            Four builders collaborating to develop Releascope — Software Delivery Intelligence &amp; Release Assurance.
          </p>
        </div>

        <div className="lp-team-grid">
          {TEAM_MEMBERS.map((member, idx) => (
            <motion.article
              key={member.slug}
              className="lp-team-card lp-team-card-link"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.28, delay: idx * 0.06, ease: 'easeOut' }}
            >
              {member.image ? (
                <img
                  src={member.image}
                  alt={member.name}
                  className="lp-team-avatar-img"
                  loading="lazy"
                />
              ) : (
                <div className="lp-team-avatar" aria-hidden="true">
                  {member.initials}
                </div>
              )}
              <h3 className="lp-team-name">{member.name}</h3>
              <p className="lp-team-handle">{member.handle}</p>
              <p className="lp-team-domain">{member.shortIntroduction}</p>
              <div
                style={{ display: 'flex', justifyContent: 'center', gap: 10, margin: '8px 0 10px' }}
                onClick={(e) => e.stopPropagation()}
              >
                {member.links.github && (
                  <a
                    href={member.links.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.name} GitHub`}
                    title="GitHub"
                    style={{ color: '#526077' }}
                  >
                    <GitBranch size={14} aria-hidden="true" />
                  </a>
                )}
                {member.links.linkedin && (
                  <a
                    href={member.links.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.name} LinkedIn`}
                    title="LinkedIn"
                    style={{ color: '#526077' }}
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
                {member.links.portfolio && (
                  <a
                    href={member.links.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.name} Portfolio`}
                    title="Portfolio"
                    style={{ color: '#526077' }}
                  >
                    <Globe size={14} aria-hidden="true" />
                  </a>
                )}
              </div>
              <a
                href={`/team/${member.slug}`}
                className="lp-team-view-cta"
                onClick={(e) => handleMemberClick(e, member.slug)}
                aria-label={`View profile for ${member.name}`}
              >
                <span>View profile</span>
                <ArrowRight size={12} aria-hidden="true" />
              </a>
            </motion.article>
          ))}
        </div>

        <div className="lp-team-meta" aria-label="Team Metadata">
          <IceCrystalAccent size={16} />
          <span>WINTER HACKS 2026</span>
          <span aria-hidden="true">·</span>
          <span>BUILD BROS</span>
          <span aria-hidden="true">·</span>
          <span>TEAM CODE: CBFR26</span>
          <IceCrystalAccent size={16} />
        </div>
      </div>
    </section>
  );
};
