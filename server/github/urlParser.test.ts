import { describe, expect, it } from 'vitest';
import { parseGitHubRepoUrl } from './urlParser';

describe('parseGitHubRepoUrl', () => {
  it('accepts GitHub repository names ending with hyphen or starting with dot', () => {
    const trailingHyphen = parseGitHubRepoUrl(
      'https://github.com/DanielRizvi/oreilly-books-collection-'
    );
    expect(trailingHyphen.owner).toBe('DanielRizvi');
    expect(trailingHyphen.repo).toBe('oreilly-books-collection-');
    expect(trailingHyphen.canonicalUrl).toBe(
      'https://github.com/DanielRizvi/oreilly-books-collection-'
    );

    const dotRepo = parseGitHubRepoUrl('https://github.com/atsoares/.github');
    expect(dotRepo.repo).toBe('.github');
  });

  it('still rejects path traversal and non-GitHub URLs', () => {
    expect(() => parseGitHubRepoUrl('https://github.com/owner/..')).toThrow();
    expect(() => parseGitHubRepoUrl('https://evil.example.com/owner/repo')).toThrow();
    expect(() => parseGitHubRepoUrl('javascript:alert(1)')).toThrow();
  });
});
