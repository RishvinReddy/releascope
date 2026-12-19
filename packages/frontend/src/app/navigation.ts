import type { NavTab } from '../components/layout/Sidebar';

/**
 * Resolve a URL pathname (including query strings, hashes, or trailing slashes)
 * into the active application navigation tab.
 */
export function getTabFromPath(pathname: string): NavTab {
  const withoutQueryOrHash = pathname.split(/[?#]/)[0];
  const clean = withoutQueryOrHash.replace(/\/+$/, '') || '/app';

  if (clean === '/app/monitoring') return 'monitoring';
  if (clean === '/app/code-studio' || clean === '/app/studio') return 'code-studio';
  if (clean === '/app/ai' || clean === '/app/ai-intelligence') return 'ai';
  if (clean === '/app/explorer') return 'explorer';
  if (clean === '/app/history') return 'history';
  if (clean === '/app/methodology') return 'methodology';
  if (clean === '/app/settings') return 'settings';
  return 'overview';
}

/**
 * Map a NavTab to its canonical application route path.
 */
export function getRouteForTab(tab: NavTab): string {
  if (tab === 'ai') return '/app/ai-intelligence';
  return `/app/${tab}`;
}
