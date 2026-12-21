# 04 — Private Repository Access (Zero-Storage) & Redacted Sharing

Private repository handling enforces strict **Zero Disk Storage** and **Explicit Consent** boundaries in [`server/index.ts`](../../server/index.ts), [`server/github/gitArchiveAdapter.ts`](../../server/github/gitArchiveAdapter.ts), and [`server/auth/redactedShareStore.ts`](../../server/auth/redactedShareStore.ts).

---

## Visual Flow Overview

![Private Repository Analysis & Ephemeral Redacted Sharing](./diagrams/04-private-repository-and-redacted-share-flow.png)

## Security & Privacy Invariants

1. **Explicit Consent Gate:** Analyzing a private repository requires `allowPrivateConsent: true` (confirmed via modal in the UI). Without it, the server rejects with `403 PRIVATE_CONSENT_REQUIRED`.
2. **OAuth Token Isolation:** The authenticated user's `session.accessToken` is used **only** when `session && allowPrivateConsent`. It is passed to `git` via transient `-c http.https://github.com/.extraHeader=...` (never embedded in clone URLs or `.git/config`).
3. **Zero Persistent Disk Writes:**
   - Never saved to `BookCacheStore` (`.cache/github-books/`).
   - Never saved to `DiscoveryEntityStore` (`.cache/discoveries/`).
   - Never saved to `.cache/git/`. Instead, `analyzeGitArchive` creates a temporary directory in `os.tmpdir()` (`storybook-git-*`) and deletes it unconditionally inside `finally { fs.rm(..., { recursive: true, force: true }) }`.
4. **Server-Side Redaction Before Sharing:** Private books can only be shared via an explicit consent action (`allowSharePrivate: true`) that strips **all** repository, PR, issue, commit, release, and file URLs on the server before storing the redacted snapshot in RAM (24-hour TTL).

---

## Private Repository Analysis Sequence

```mermaid
sequenceDiagram
    actor User
    participant SPA as Frontend SPA
    participant API as POST /api/books/analyze
    participant Sessions as InMemorySessionStore (RAM)
    participant GH as GitHub REST API
    participant TmpGit as Ephemeral Temp Dir (os.tmpdir)
    participant Disk as .cache/* (Persistent Disk)

    User->>SPA: Click private repo on My GitHub Shelf
    SPA->>User: Show Private Repository Consent Modal
    User->>SPA: Confirm "Generate in memory (Zero Disk Storage)"

    SPA->>API: POST /api/books/analyze { url, allowPrivateConsent: true } (with cookie)
    API->>Sessions: getSession(gh_storybook_sid)
    API->>API: effectiveToken = session.accessToken (RAM only)

    par GitHub REST API (Authenticated)
        API->>GH: Fetch private repo metadata, PRs, issues, commits, releases
        GH-->>API: RawGitHubDataset (repo.private === true)
    and Ephemeral Blobless Git Archive
        API->>TmpGit: mkdtemp("storybook-git-")
        API->>GH: git -c http.extraHeader=Bearer clone --bare --filter=blob:none
        API->>TmpGit: git log, ls-tree, name-status diffs
        API->>TmpGit: finally -> fs.rm(tempDir, recursive: true, force: true)
    end

    alt allowPrivateConsent !== true
        API-->>SPA: 403 { code: "PRIVATE_CONSENT_REQUIRED" }
    else allowPrivateConsent === true
        API->>API: runEditorialDiscovery() + generateStoryBookFromLiveGitHub() + applyLivingBookState(book, null, dataset)
        API->>API: Mark book.isPrivate = true + ephemeral provenanceNote
        Note over API,Disk: ZERO writes to BookCacheStore, DiscoveryEntityStore, or .cache/git
        API-->>SPA: 200 { book, discoveriesCount, ephemeral: true }
    end
```

---

## Ephemeral Redacted Share Link Sequence

```mermaid
sequenceDiagram
    actor Owner as Authenticated Owner
    actor Recipient as Share Link Recipient
    participant SPA as Frontend SPA
    participant API as Local Hono API
    participant ShareStore as InMemoryRedactedShareStore (RAM, 24h TTL)

    Owner->>SPA: Click "Share Book" on private book
    SPA->>Owner: Show Private Share Redaction Confirmation Modal
    Owner->>SPA: Confirm explicit redacted share
    SPA->>API: POST /api/shares/private { allowSharePrivate: true, book } (with session cookie)
    API->>API: Verify active OAuth session (401 if unauthenticated)
    API->>ShareStore: create(session.user.login, book)
    ShareStore->>ShareStore: redactPrivateBookForSharing(book) — strip repoUrl, evidence URLs, referenceIndex URLs, discussion/timeline/footprint URLs; keep ONLY public contributor profile URLs
    ShareStore-->>API: { token (24-byte random), book (redacted), expiresAt }
    API-->>SPA: 200 { token, sharePath: "/?share=<token>", expiresAt, book }

    Note over Recipient,ShareStore: Recipient Opens Shared Link
    Recipient->>SPA: Open /?share=<token>
    SPA->>API: GET /api/shares/:token
    API->>ShareStore: get(token) (checks length >= 16 & TTL)
    alt Valid & not expired
        API-->>SPA: 200 { book (isRedactedShare: true), expiresAt }
    else Missing or expired
        API-->>SPA: 404 "Shared book link not found or expired."
    end

    Note over Owner,ShareStore: Owner Revokes Share Link
    Owner->>SPA: Click "Revoke Share Link"
    SPA->>API: DELETE /api/shares/:token (with session cookie)
    API->>ShareStore: revoke(token, session.user.login)
    alt Requester is not ownerLogin
        API-->>SPA: 403 Forbidden
    else Requester is ownerLogin
        API-->>SPA: 200 { revoked: true }
    end
```
