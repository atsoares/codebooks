import { randomBytes } from 'node:crypto';
import type {
  BookContributor,
  PerspectiveEdition,
  ReadingPerspective,
  StoryBook,
  StoryPage,
} from '../../src/types/storybook';

function sanitizeContributor(c: BookContributor): BookContributor {
  // ONLY public GitHub contributor profile URLs remain clickable in redacted shares.
  const safeProfileUrl =
    c.profileUrl && /^https:\/\/github\.com\/[a-zA-Z0-9-]+$/i.test(c.profileUrl)
      ? c.profileUrl
      : `https://github.com/${encodeURIComponent(c.login)}`;
  return {
    ...c,
    profileUrl: safeProfileUrl,
  };
}

function redactPage(page: StoryPage): StoryPage {
  return {
    ...page,
    evidence: page.evidence.map((ev) => ({
      ...ev,
      url: '',
    })),
    referenceIndex: page.referenceIndex?.map((ref) => ({
      ...ref,
      url: '',
    })),
    discussions: page.discussions?.map((d) => ({
      ...d,
      evidenceUrl: '',
    })),
    timelineEvents: page.timelineEvents?.map((evt) => ({
      ...evt,
      evidence: evt.evidence ? { ...evt.evidence, url: '' } : undefined,
    })),
    contributors: page.contributors?.map(sanitizeContributor),
  };
}

function redactEdition(edition: PerspectiveEdition): PerspectiveEdition {
  return {
    ...edition,
    pages: edition.pages.map(redactPage),
  };
}

/**
 * Server-side redaction boundary for shared private-repository books (LAB-RULE-02).
 * Strips ALL repository, PR, commit, issue, release, and file URLs so readers with
 * the share link can read the editorial story without accessing the private repo,
 * while preserving ONLY public GitHub contributor profile links.
 */
export function redactPrivateBookForSharing(book: StoryBook): StoryBook {
  const editions: Record<ReadingPerspective, PerspectiveEdition> = {
    developer: redactEdition(book.editions.developer),
    product: redactEdition(book.editions.product),
  };

  return {
    ...book,
    repoUrl: '',
    isPrivate: true,
    isRedactedShare: true,
    provenanceNote: {
      default:
        'Shared read-only edition of a private repository — all repository, PR, issue, and commit links are disabled; only public contributor profile links remain active.',
    },
    contributors: book.contributors.map(sanitizeContributor),
    editions,
    footprint: {
      ...book.footprint,
      items: book.footprint.items.map((item) => ({
        ...item,
        evidenceUrl: '',
      })),
    },
  };
}

export interface RedactedShareEntry {
  token: string;
  ownerLogin: string;
  book: StoryBook;
  createdAt: number;
  expiresAt: number;
}

const DEFAULT_SHARE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Ephemeral, RAM-only store for user-approved redacted private book shares.
 * Never persists private repository content to disk.
 */
export class InMemoryRedactedShareStore {
  private readonly shares = new Map<string, RedactedShareEntry>();

  create(ownerLogin: string, book: StoryBook, ttlMs = DEFAULT_SHARE_TTL_MS): RedactedShareEntry {
    this.pruneExpired();
    const token = randomBytes(24).toString('base64url');
    const now = Date.now();
    const redactedBook = redactPrivateBookForSharing(book);
    const entry: RedactedShareEntry = {
      token,
      ownerLogin: ownerLogin.toLowerCase(),
      book: redactedBook,
      createdAt: now,
      expiresAt: now + ttlMs,
    };
    this.shares.set(token, entry);
    return entry;
  }

  get(token: string): RedactedShareEntry | null {
    if (!token || token.length < 16) return null;
    const entry = this.shares.get(token);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.shares.delete(token);
      return null;
    }
    return entry;
  }

  revoke(token: string, requesterLogin: string): 'revoked' | 'not_found' | 'forbidden' {
    const entry = this.shares.get(token);
    if (!entry) return 'not_found';
    if (entry.ownerLogin !== requesterLogin.toLowerCase()) return 'forbidden';
    this.shares.delete(token);
    return 'revoked';
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [token, entry] of this.shares.entries()) {
      if (now > entry.expiresAt) this.shares.delete(token);
    }
  }
}
