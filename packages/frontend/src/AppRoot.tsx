import React from 'react';
import { Router, useRouter } from './router/Router';
import { LandingPageView } from './components/landing/LandingPageView';
import { NotFoundView } from './components/common/NotFoundView';
import { App } from './App';

export const RouteSwitch: React.FC = () => {
  const { path } = useRouter();

  // Normalize path by stripping query strings and trailing slashes (except root '/')
  const cleanPath = path.split('?')[0].replace(/\/+$/, '') || '/';

  // Landing page route
  if (cleanPath === '/' || cleanPath === '/index.html') {
    return <LandingPageView />;
  }

  // DeployPulse Application routes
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

