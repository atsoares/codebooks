# 02 — Authentication, Sign-In (GitHub OAuth 2.0) & Public Profile Explorer

Authentication is **optional**. Users can analyze public repositories and browse public GitHub profiles without signing in. When GitHub OAuth is configured in `.env`, sign-in enables listing and analyzing the user's personal repositories (including private ones under zero-storage rules).

---

## Visual Flow Overview

![GitHub OAuth 2.0 Sign-In, RAM-Only Sessions & Public Profiles](./diagrams/02-auth-and-sign-in-flow.png)

## Security Controls Applied on Every `/api/*` Request

Defined in [`server/index.ts`](../../server/index.ts):
1. **Localhost Origin Check:** Any request with an `Origin` header not matching `^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$` is rejected with `403`.
2. **JSON Content-Type Check:** `POST` and `PATCH` requests (except `POST /api/auth/logout`) must include `Content-Type: application/json`, otherwise rejected with `415`.
3. **RAM-Only Token Storage:** OAuth `access_token` values live **only** inside `InMemorySessionStore` in server memory (8-hour TTL) and are never serialized to disk, logs, or browser responses.

---

## GitHub OAuth 2.0 Sign-In & Sign-Out Sequence

```mermaid
sequenceDiagram
    actor User
    participant SPA as Frontend SPA (127.0.0.1:5173)
    participant API as Local Hono API (127.0.0.1:3001)
    participant Store as InMemorySessionStore (RAM)
    participant GH as GitHub OAuth & REST API

    User->>SPA: Open app
    SPA->>API: GET /api/auth/me (credentials: include)
    API->>Store: getSession(cookie gh_storybook_sid)
    API-->>SPA: { authenticated, oauthConfigured, user }

    User->>SPA: Click "Sign in with GitHub"
    SPA->>API: Navigate GET /api/auth/github/start
    alt OAuth env vars missing
        API-->>SPA: 503 OAUTH_NOT_CONFIGURED
    else OAuth configured
        API->>Store: createOAuthState("/") -> 24-byte random state (10m TTL)
        API-->>User: 302 Redirect -> github.com/login/oauth/authorize (scope: "read:user repo", state)
    end

    User->>GH: Approve GitHub OAuth consent
    GH-->>API: GET /api/auth/github/callback?code=...&state=...
    API->>Store: consumeOAuthState(state) (one-time use)
    alt Invalid or expired state
        API-->>SPA: 302 Redirect /?auth_error=invalid_state
    else Valid state
        API->>GH: POST github.com/login/oauth/access_token (client_id, client_secret, code)
        GH-->>API: { access_token }
        API->>GH: GET api.github.com/user (Bearer access_token)
        GH-->>API: { login, name, avatar_url, html_url }
        API->>Store: createSession(authUser, access_token) (8h TTL)
        API-->>SPA: 302 Redirect /?auth=ok + Set-Cookie: gh_storybook_sid=...; HttpOnly; SameSite=Lax; Path=/
    end

    Note over SPA,API: Loading Authenticated User's Personal Shelf
    SPA->>API: GET /api/auth/repos (credentials: include)
    API->>Store: getSession(sid)
    API->>GH: GET api.github.com/user/repos?affiliation=owner,collaborator&sort=pushed&per_page=24
    GH-->>API: RawGitHubRepo[]
    API->>API: Exclude owner/owner profile README repo; mask private repoUrl
    API-->>SPA: { user, books: LibraryBookSummary[] } (never written to disk)

    Note over User,Store: Sign-Out
    User->>SPA: Click "Sign out"
    SPA->>API: POST /api/auth/logout (credentials: include)
    API->>Store: deleteSession(sid)
    API-->>SPA: 200 { ok: true } + Set-Cookie: gh_storybook_sid=; Max-Age=0
```

---

## Public Profile Shelf Explorer (No Login Required)

Any visitor can inspect a GitHub user's public shelf via `@Profile` mode in `DeveloperLibrary`:

```mermaid
sequenceDiagram
    actor User
    participant SPA as DeveloperLibrary
    participant API as Local Hono API
    participant GH as GitHub REST API

    User->>SPA: Enter GitHub username (@username)
    SPA->>API: GET /api/profiles/:username/books
    API->>API: Validate GITHUB_USERNAME_REGEX
    API->>GH: Parallel GET /users/:username & /users/:username/repos?type=owner&sort=pushed&per_page=24 (optional GITHUB_TOKEN)
    GH-->>API: Profile + RawGitHubRepo[]
    API->>API: Defense-in-depth filter: exclude private === true AND owner/owner profile README
    API-->>SPA: { profile, books: LibraryBookSummary[] }
```
