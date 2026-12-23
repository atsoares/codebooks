import { describe, expect, it } from 'vitest';
import { buildRoutePath, parseAppRoute } from './router';

describe('Codebooks SPA URL Router', () => {
  it('parses and builds canonical paths for library, profile, cover, reader, footprint, and share', () => {
    expect(parseAppRoute('/')).toEqual({ kind: 'library' });
    expect(parseAppRoute('/my-shelf')).toEqual({ kind: 'my-shelf' });
    expect(parseAppRoute('/explore')).toEqual({ kind: 'explore' });
    expect(buildRoutePath({ kind: 'my-shelf' })).toBe('/my-shelf');
    expect(buildRoutePath({ kind: 'explore' })).toBe('/explore');
    expect(parseAppRoute('/u/atsoares')).toEqual({ kind: 'profile', username: 'atsoares' });
    expect(parseAppRoute('/collections/backend-apis')).toEqual({
      kind: 'collection',
      slug: 'backend-apis',
    });
    expect(buildRoutePath({ kind: 'collection', slug: 'made-in-brazil' })).toBe(
      '/collections/made-in-brazil'
    );
    expect(parseAppRoute('/book/basecamp/fizzy')).toEqual({
      kind: 'cover',
      owner: 'basecamp',
      repo: 'fizzy',
    });
    expect(parseAppRoute('/book/basecamp/fizzy/read')).toEqual({
      kind: 'reader',
      owner: 'basecamp',
      repo: 'fizzy',
    });
    expect(parseAppRoute('/book/basecamp/fizzy/footprint')).toEqual({
      kind: 'footprint',
      owner: 'basecamp',
      repo: 'fizzy',
    });
    expect(parseAppRoute('/share/tok123')).toEqual({ kind: 'share', token: 'tok123' });

    expect(buildRoutePath({ kind: 'cover', owner: 'atsoares', repo: 'holidayApi' })).toBe(
      '/book/atsoares/holidayApi'
    );
    expect(buildRoutePath({ kind: 'reader', owner: 'atsoares', repo: 'holidayApi' })).toBe(
      '/book/atsoares/holidayApi/read'
    );
  });

  it('remains backward-compatible with legacy ?book= and ?share= query strings', () => {
    expect(parseAppRoute('/', '?book=reactjs/rfcs')).toEqual({
      kind: 'cover',
      owner: 'reactjs',
      repo: 'rfcs',
    });
    expect(parseAppRoute('/', '?book=reactjs/rfcs&section=footprint')).toEqual({
      kind: 'footprint',
      owner: 'reactjs',
      repo: 'rfcs',
    });
    expect(parseAppRoute('/', '?share=abc999')).toEqual({ kind: 'share', token: 'abc999' });
  });
});
