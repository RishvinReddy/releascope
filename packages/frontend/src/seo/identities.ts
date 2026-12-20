import { TEAM_MEMBERS, type TeamMember } from '../data/teamMembers';
import { getCanonicalUrl } from './structuredData';

export function getVerifiedSameAsUrls(member: TeamMember): string[] {
  const urls: string[] = [];
  if (member.links.github) urls.push(member.links.github);
  if (member.links.linkedin) urls.push(member.links.linkedin);
  if (member.links.portfolio) urls.push(member.links.portfolio);
  if (member.links.venture?.url) urls.push(member.links.venture.url);
  return urls.filter((u) => u.startsWith('https://'));
}

export function getMemberKeywords(member: TeamMember): string[] {
  const raw = [
    member.name,
    member.handle,
    `${member.name} Releascope`,
    `${member.name} GitHub`,
    `${member.name} LinkedIn`,
    `${member.name} portfolio`,
    'Build Bros',
    'Winter Hacks 2026',
    ...member.domains,
    ...member.skillGroups.flatMap((g) => g.items),
    ...member.projects.map((p) => p.name),
    ...(member.experience.map((e) => e.organization))
  ];
  return Array.from(new Set(raw.filter(Boolean)));
}

export function buildPersonStructuredData(
  member: TeamMember,
  canonicalUrl: string
): Record<string, unknown> {
  const baseOrigin = canonicalUrl.split('/team/')[0];
  const sameAs = getVerifiedSameAsUrls(member);
  const knowsAbout = Array.from(
    new Set([...member.domains, ...member.skillGroups.flatMap((g) => g.items)])
  );

  const personNode: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${canonicalUrl}#person`,
    name: member.name,
    alternateName: member.handle,
    url: canonicalUrl,
    description: member.biography[0] || member.shortIntroduction,
    sameAs,
    knowsAbout,
    memberOf: {
      '@type': 'Project',
      name: 'Build Bros — Releascope (Winter Hacks 2026)',
      url: `${baseOrigin}/team`
    }
  };

  if (member.image) {
    personNode.image = `${baseOrigin}${member.image}`;
  }

  if (member.experience.length > 0 && member.experience[0].organization) {
    personNode.affiliation = {
      '@type': 'Organization',
      name: member.experience[0].organization
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        url: canonicalUrl,
        name: `${member.name} (${member.handle}) — Build Bros | Releascope`,
        mainEntity: { '@id': `${canonicalUrl}#person` }
      },
      personNode,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Releascope', item: `${baseOrigin}/` },
          { '@type': 'ListItem', position: 2, name: 'Build Bros Team', item: `${baseOrigin}/team` },
          { '@type': 'ListItem', position: 3, name: member.name, item: canonicalUrl }
        ]
      }
    ]
  };
}

export function buildTeamDirectoryStructuredData(canonicalUrl: string): Record<string, unknown> {
  const baseOrigin = canonicalUrl.replace(/\/team\/?$/, '').replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        url: canonicalUrl,
        name: 'Build Bros — Releascope Engineering Team | Winter Hacks 2026',
        description:
          'Meet the four builders behind Releascope: Rishvin Reddy, Navari Yashwanth Reddy, Pocharam Gayathri, and Guggilla Yogamruth Reddy.'
      },
      ...TEAM_MEMBERS.map((member) => ({
        '@type': 'Person',
        '@id': `${getCanonicalUrl(`/team/${member.slug}`)}#person`,
        name: member.name,
        url: getCanonicalUrl(`/team/${member.slug}`),
        sameAs: getVerifiedSameAsUrls(member)
      })),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Releascope', item: `${baseOrigin}/` },
          { '@type': 'ListItem', position: 2, name: 'Build Bros Team', item: canonicalUrl }
        ]
      }
    ]
  };
}
