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
  if (clean === '/app/ai-chat' || clean === '/ai-chat') return 'ai-chat';
  if (clean === '/app/local-ai' || clean === '/local-ai' || clean.startsWith('/app/local-ai/')) return 'local-ai';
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
  if (tab === 'ai-chat') return '/app/ai-chat';
  if (tab === 'local-ai') return '/app/local-ai';
  return `/app/${tab}`;
}
