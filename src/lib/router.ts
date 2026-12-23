/**
 * Clean SPA URL Router for Codebooks (https://codebooks.dev).
 *
 * Canonical route map:
 * - `/`                             -> Library / Bookshelf Home
 * - `/u/:username`                  -> Public GitHub User Bookshelf
 * - `/book/:owner/:repo`            -> Book Editorial Cover
 * - `/book/:owner/:repo/read`       -> Book Reader (Flipbook 3D / Continuous PDF)
 * - `/book/:owner/:repo/footprint`  -> My Footprint inside Book
 * - `/share/:token`                 -> Redacted Private Share Link
 *
 * Also stays 100% backward-compatible with legacy query params (`/?book=owner/repo`, `/?share=token`).
 */

export type AppRoute =
  | { kind: 'library' }
  | { kind: 'my-shelf' }
  | { kind: 'explore' }
  | { kind: 'collections' }
  | { kind: 'collection'; slug: string }
  | { kind: 'profile'; username: string }
  | { kind: 'cover'; owner: string; repo: string }
  | { kind: 'reader'; owner: string; repo: string }
  | { kind: 'footprint'; owner: string; repo: string }
  | { kind: 'share'; token: string };

export function parseAppRoute(pathname: string, search = ''): AppRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  // 1. Canonical path routes
  if (cleanPath === '/my-shelf' || cleanPath === '/me') {
    return { kind: 'my-shelf' };
  }

  if (cleanPath === '/explore' || cleanPath === '/trending') {
    return { kind: 'explore' };
  }

  const shareMatch = cleanPath.match(/^\/share\/([^/]+)$/);
  if (shareMatch?.[1]) {
    return { kind: 'share', token: decodeURIComponent(shareMatch[1]) };
  }

  if (cleanPath === '/collections') {
    return { kind: 'collections' };
  }

  const collectionMatch = cleanPath.match(/^\/collections\/([^/]+)$/);
  if (collectionMatch?.[1]) {
    return { kind: 'collection', slug: decodeURIComponent(collectionMatch[1]) };
  }

  const profileMatch = cleanPath.match(/^\/u\/([^/]+)$/);
  if (profileMatch?.[1]) {
    return { kind: 'profile', username: decodeURIComponent(profileMatch[1]) };
  }

  const bookMatch = cleanPath.match(/^\/book\/([^/]+)\/([^/]+)(?:\/(read|footprint))?$/);
  if (bookMatch?.[1] && bookMatch?.[2]) {
    const owner = decodeURIComponent(bookMatch[1]);
    const repo = decodeURIComponent(bookMatch[2]);
    const sub = bookMatch[3];
    if (sub === 'read') return { kind: 'reader', owner, repo };
    if (sub === 'footprint') return { kind: 'footprint', owner, repo };
    return { kind: 'cover', owner, repo };
  }

  // 2. Backward-compatible query routes
  const shareToken = params.get('share');
  if (shareToken) {
    return { kind: 'share', token: shareToken };
  }

  const bookParam = params.get('book');
  if (bookParam && bookParam.includes('/')) {
    const [owner, repo] = bookParam.split('/');
    if (owner && repo) {
      const section = params.get('section');
      if (section === 'footprint') return { kind: 'footprint', owner, repo };
      if (section === 'read') return { kind: 'reader', owner, repo };
      return { kind: 'cover', owner, repo };
    }
  }

  return { kind: 'library' };
}

export function buildRoutePath(route: AppRoute): string {
  switch (route.kind) {
    case 'library':
      return '/';
    case 'my-shelf':
      return '/my-shelf';
    case 'explore':
      return '/explore';
    case 'collections':
      return '/collections';
    case 'collection':
      return `/collections/${encodeURIComponent(route.slug)}`;
    case 'profile':
      return `/u/${encodeURIComponent(route.username)}`;
    case 'cover':
      return `/book/${encodeURIComponent(route.owner)}/${encodeURIComponent(route.repo)}`;
    case 'reader':
      return `/book/${encodeURIComponent(route.owner)}/${encodeURIComponent(route.repo)}/read`;
    case 'footprint':
      return `/book/${encodeURIComponent(route.owner)}/${encodeURIComponent(route.repo)}/footprint`;
    case 'share':
      return `/share/${encodeURIComponent(route.token)}`;
  }
}

export function syncBrowserUrl(route: AppRoute, replace = false): void {
  if (typeof window === 'undefined' || !window.history) return;
  const target = buildRoutePath(route);
  if (window.location.pathname === target && !window.location.search) return;
  try {
    if (replace) {
      window.history.replaceState(null, '', target);
    } else {
      window.history.pushState(null, '', target);
    }
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}
