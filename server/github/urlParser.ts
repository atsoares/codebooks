export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
  slug: string;
}

const OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38}[A-Za-z0-9])?$/;
// GitHub allows repository names starting/ending with '.', '_', or '-' (e.g. '.github', 'oreilly-books-collection-')
const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

export function parseGitHubRepoUrl(input: string): ParsedGitHubRepo {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Please enter a GitHub repository URL (e.g. https://github.com/reactjs/rfcs).');
  }

  let owner = '';
  let repo = '';

  // Support shorthand "owner/repo" as well as full URLs
  if (/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(trimmed)) {
    [owner, repo] = trimmed.split('/');
  } else {
    let url: URL;
    try {
      url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    } catch {
      throw new Error('Invalid URL format. Expected https://github.com/<owner>/<repo>.');
    }

    const host = url.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') {
      throw new Error('Only public github.com repository URLs are supported.');
    }

    const parts = url.pathname
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length < 2) {
      throw new Error('URL must include both owner and repository name (e.g. github.com/reactjs/rfcs).');
    }

    owner = parts[0];
    repo = parts[1].replace(/\.git$/i, '');
  }

  if (
    !OWNER_REGEX.test(owner) ||
    !REPO_REGEX.test(repo) ||
    repo === '.' ||
    repo === '..' ||
    owner.includes('..') ||
    repo.includes('..')
  ) {
    throw new Error('Invalid GitHub owner or repository name.');
  }

  const normalizedOwner = owner.toLowerCase();
  const normalizedRepo = repo.toLowerCase();

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
    slug: `${normalizedOwner}-${normalizedRepo}`,
  };
}
