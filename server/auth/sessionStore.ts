import { randomBytes } from 'node:crypto';

export interface AuthUser {
  login: string;
  name?: string | null;
  avatarUrl?: string;
  profileUrl: string;
}

export interface AuthSession {
  sessionId: string;
  user: AuthUser;
  /** Kept strictly in server RAM; NEVER serialized to browser responses, disk, or logs. */
  accessToken: string;
  createdAt: number;
  expiresAt: number;
}

interface OAuthStateEntry {
  createdAt: number;
  expiresAt: number;
  returnTo: string;
}

export const SESSION_COOKIE_NAME = 'gh_storybook_sid';
const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Ephemeral, RAM-only GitHub OAuth session store.
 * Guarantees zero disk persistence of user access tokens.
 */
export class InMemorySessionStore {
  private readonly sessions = new Map<string, AuthSession>();
  private readonly oauthStates = new Map<string, OAuthStateEntry>();

  createOAuthState(returnTo = '/'): string {
    this.pruneExpired();
    const state = randomBytes(24).toString('base64url');
    const now = Date.now();
    this.oauthStates.set(state, {
      createdAt: now,
      expiresAt: now + OAUTH_STATE_TTL_MS,
      returnTo,
    });
    return state;
  }

  consumeOAuthState(state: string): { valid: boolean; returnTo: string } {
    this.pruneExpired();
    const entry = this.oauthStates.get(state);
    if (!entry) return { valid: false, returnTo: '/' };
    this.oauthStates.delete(state);
    if (Date.now() > entry.expiresAt) return { valid: false, returnTo: '/' };
    return { valid: true, returnTo: entry.returnTo };
  }

  createSession(user: AuthUser, accessToken: string, ttlMs = DEFAULT_SESSION_TTL_MS): AuthSession {
    this.pruneExpired();
    const sessionId = randomBytes(24).toString('base64url');
    const now = Date.now();
    const session: AuthSession = {
      sessionId,
      user,
      accessToken,
      createdAt: now,
      expiresAt: now + ttlMs,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  getSession(sessionId: string | undefined): AuthSession | null {
    if (!sessionId) return null;
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(sessionId);
      return null;
    }
    return session;
  }

  deleteSession(sessionId: string | undefined): void {
    if (!sessionId) return;
    this.sessions.delete(sessionId);
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [id, sess] of this.sessions.entries()) {
      if (now > sess.expiresAt) this.sessions.delete(id);
    }
    for (const [st, entry] of this.oauthStates.entries()) {
      if (now > entry.expiresAt) this.oauthStates.delete(st);
    }
  }
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function buildSessionCookieHeader(
  sessionId: string,
  maxAgeSeconds = 28_800,
  secure = false
): string {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secureAttr}`;
}

export function buildClearSessionCookieHeader(secure = false): string {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureAttr}`;
}
