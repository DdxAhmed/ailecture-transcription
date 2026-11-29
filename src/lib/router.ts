import type { AppRoute } from '../types';

const ROUTE_SLUGS: Record<AppRoute, string> = {
  home: '',
  transcribe: 'transcribe',
  history: 'history',
  settings: 'settings',
  about: 'about',
};

function normalizeBase(baseUrl: string): string {
  if (!baseUrl || baseUrl === '/') return '/';
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

export function resolveRouteFromLocation(
  pathname: string = typeof window !== 'undefined' ? window.location.pathname : '/',
  baseUrl: string = import.meta.env.BASE_URL || '/'
): AppRoute {
  const base = normalizeBase(baseUrl);
  let relative = pathname;
  if (base !== '/' && relative.startsWith(base)) {
    relative = relative.slice(base.length);
  } else if (base !== '/' && `${relative}/` === base) {
    relative = '';
  }

  const slug = relative.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  switch (slug) {
    case 'transcribe':
      return 'transcribe';
    case 'history':
      return 'history';
    case 'settings':
      return 'settings';
    case 'about':
      return 'about';
    default:
      return 'home';
  }
}

export function buildPathForRoute(
  route: AppRoute,
  baseUrl: string = import.meta.env.BASE_URL || '/'
): string {
  const base = normalizeBase(baseUrl);
  const slug = ROUTE_SLUGS[route];
  if (!slug) return base;
  return `${base}${slug}`;
}
