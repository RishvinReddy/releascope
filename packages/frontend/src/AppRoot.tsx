import React from 'react';
import { Router, useRouter } from './router/Router';
import { LandingPageView } from './components/landing/LandingPageView';
import { NotFoundView } from './components/common/NotFoundView';
import { TeamMemberProfilePage } from './pages/TeamMemberProfilePage';
import { JournalPage } from './components/journal/JournalPage';
import { getTeamMemberBySlug } from './data/teamMembers';
import { App } from './App';

export const RouteSwitch: React.FC = () => {
  const { path } = useRouter();

  // Normalize path by stripping query strings and trailing slashes (except root '/')
  const cleanPath = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';

  // Landing page route (and /team directory root)
  if (cleanPath === '/' || cleanPath === '/index.html' || cleanPath === '/team') {
    return <LandingPageView />;
  }

  // Releascope Journal & Publications route
  if (cleanPath === '/journal') {
    return <JournalPage />;
  }

  // Individual Build Bros team member profile routes (/team/:slug)
  if (cleanPath.startsWith('/team/')) {
    const slug = cleanPath.slice('/team/'.length);
    const member = getTeamMemberBySlug(slug);
    if (member) {
      return <TeamMemberProfilePage member={member} />;
    }
    return <NotFoundView />;
  }

  // Releascope Application routes
  if (cleanPath === '/app' || cleanPath.startsWith('/app/')) {
    return <App />;
  }

  // 404 Not Found for any other path
  return <NotFoundView />;
};

export const AppRoot: React.FC = () => {
  return (
    <Router>
      <RouteSwitch />
    </Router>
  );
};

export default AppRoot;
