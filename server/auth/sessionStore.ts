import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export interface AuthUser {
  login: string;
  name?: string | null;
  avatarUrl?: string;
  profileUrl: string;
}

export interface AuthSession {
  sessionId: string;
  user: AuthUser;
  /** Kept strictly in server RAM or inside the AES-256-GCM HttpOnly cookie; NEVER written to disk, SQL, or logs. */
  accessToken: string;
  createdAt: number;
  expiresAt: number;
}

interface OAuthStateEntry {
  createdAt: number;
  expiresAt: number;
  returnTo: string;
}

interface SealedSessionPayload {
  id: string;
  u: {
    l: string;
    n?: string | null;
    a?: string;
    p: string;
  };
  t: string;
  c: number;
  e: number;
}

export const SESSION_COOKIE_NAME = 'gh_storybook_sid';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const DEFAULT_SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SEAL_VERSION = 'v1';

// Process-scoped ephemeral fallback when SESSION_SECRET is unset (local dev only).
const EPHEMERAL_FALLBACK_KEY = randomBytes(32);

function deriveEncryptionKey(secret?: string): Buffer {
  const trimmed = (secret ?? process.env.SESSION_SECRET ?? '').trim();
  if (!trimmed) {
    return EPHEMERAL_FALLBACK_KEY;
  }
  return createHash('sha256').update(trimmed, 'utf8').digest();
}

export function sealSessionPayload(
  payload: SealedSessionPayload,
  secret?: string
): string {
  const key = deriveEncryptionKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${SEAL_VERSION}.${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function unsealSessionPayload(
  token: string,
  secret?: string
): SealedSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 4 || parts[0] !== SEAL_VERSION) {
      return null;
    }
    const iv = Buffer.from(parts[1]!, 'base64url');
    const authTag = Buffer.from(parts[2]!, 'base64url');
    const ciphertext = Buffer.from(parts[3]!, 'base64url');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return null;
    }
    const key = deriveEncryptionKey(secret);
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as Partial<SealedSessionPayload>;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.t !== 'string' ||
      typeof parsed.c !== 'number' ||
      typeof parsed.e !== 'number' ||
      !parsed.u ||
      typeof parsed.u.l !== 'string' ||
      typeof parsed.u.p !== 'string'
    ) {
      return null;
    }
    if (Date.now() > parsed.e) {
      return null;
    }
    return parsed as SealedSessionPayload;
  } catch {
    return null;
  }
}

/**
 * Zero-DB, Zero-Disk GitHub OAuth session store backed by AES-256-GCM encrypted HttpOnly cookies.
 * Survives server restarts and Railway deploys whenever `SESSION_SECRET` is configured,
 * without ever writing OAuth tokens to disk, `.cache/`, or SQL.
 */
export class InMemorySessionStore {
  private readonly sessions = new Map<string, AuthSession>();
  private readonly revokedIds = new Map<string, number>();
  private readonly oauthStates = new Map<string, OAuthStateEntry>();
  private readonly secret?: string;

  constructor(secret?: string) {
    this.secret = secret;
  }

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

  createSession(
    user: AuthUser,
    accessToken: string,
    ttlMs = DEFAULT_SESSION_TTL_MS
  ): AuthSession {
    this.pruneExpired();
    const id = randomBytes(16).toString('base64url');
    const now = Date.now();
    const expiresAt = now + ttlMs;
    const sealedToken = sealSessionPayload(
      {
        id,
        u: {
          l: user.login,
          ...(user.name !== undefined ? { n: user.name } : {}),
          ...(user.avatarUrl ? { a: user.avatarUrl } : {}),
          p: user.profileUrl,
        },
        t: accessToken,
        c: now,
        e: expiresAt,
      },
      this.secret
    );
    const session: AuthSession = {
      sessionId: sealedToken,
      user,
      accessToken,
      createdAt: now,
      expiresAt,
    };
    this.sessions.set(sealedToken, session);
    return session;
  }

  getSession(sessionToken: string | undefined): AuthSession | null {
    if (!sessionToken) return null;
    const cached = this.sessions.get(sessionToken);
    if (cached) {
      if (Date.now() > cached.expiresAt) {
        this.sessions.delete(sessionToken);
        return null;
      }
      return cached;
    }

    // Stateless AES-256-GCM decryption (survives deploys/restarts when SESSION_SECRET is set)
    const payload = unsealSessionPayload(sessionToken, this.secret);
    if (!payload) return null;
    if (this.revokedIds.has(payload.id)) return null;

    const restored: AuthSession = {
      sessionId: sessionToken,
      user: {
        login: payload.u.l,
        name: payload.u.n,
        avatarUrl: payload.u.a,
        profileUrl: payload.u.p,
      },
      accessToken: payload.t,
      createdAt: payload.c,
      expiresAt: payload.e,
    };
    return restored;
  }

  deleteSession(sessionToken: string | undefined): void {
    if (!sessionToken) return;
    this.sessions.delete(sessionToken);
    const payload = unsealSessionPayload(sessionToken, this.secret);
    if (payload) {
      this.revokedIds.set(payload.id, payload.e);
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [id, sess] of this.sessions.entries()) {
      if (now > sess.expiresAt) this.sessions.delete(id);
    }
    for (const [id, exp] of this.revokedIds.entries()) {
      if (now > exp) this.revokedIds.delete(id);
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
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function buildSessionCookieHeader(
  sessionToken: string,
  maxAgeSeconds = SESSION_TTL_SECONDS,
  secure = false
): string {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secureAttr}`;
}

export function buildClearSessionCookieHeader(secure = false): string {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureAttr}`;
}
