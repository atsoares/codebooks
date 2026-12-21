# 03 — Public Repository Access, Caching & Discovery Flow

Public repositories work **with or without login** (using unauthenticated GitHub REST access up to 60 req/hr, or an optional server-side `GITHUB_TOKEN` in `.env` for 5,000 req/hr).

---

## Public Repository Analysis & Living Refresh Sequence

![Public Repository Analysis, Caching & Discovery Persistence](./diagrams/03-public-repository-flow.png)

```mermaid
sequenceDiagram
    actor User
    participant SPA as Frontend SPA
    participant API as POST /api/books/analyze
    participant BookRepo as BookCacheStore (.cache/github-books/)
    participant DiscRepo as DiscoveryEntityStore (.cache/discoveries/)
    participant Engine as 4-Level Engine (githubClient + gitArchive + editorial)
    participant GitCache as Local Bare Cache (.cache/git/)
    participant GH as GitHub API & Git HTTP

    User->>SPA: Submit GitHub URL or click shelf book
    SPA->>API: POST /api/books/analyze { url, forceRefresh? }
    API->>API: Validate AnalyzeRepoRequestSchema + parseGitHubRepoUrl(url)

    alt useIllustrativeFallback === true (explicit user opt-in)
        API-->>SPA: 200 { book: curatedFallback } (never automatic)
    end

    API->>BookRepo: get(owner, repo)
    alt Cached book exists AND forceRefresh !== true
        BookRepo-->>API: existingCachedBook
        API-->>SPA: 200 { book: existingCachedBook }
    else Cache miss OR forceRefresh === true
        API->>Engine: fetchLiveGitHubDataset(owner, repo, { authToken: GITHUB_TOKEN, previousHeadSha })
        par GitHub REST & Search API
            Engine->>GH: Fetch metadata, README, manifests, docs, PRs, issues, commits, releases, comments
            GH-->>Engine: REST/Search payloads
        and Blobless Git Archive
            Engine->>GitCache: Check .cache/git/<owner>__<repo>.git
            alt Already cloned
                Engine->>GH: git fetch --filter=blob:none --no-tags origin HEAD
            else First time
                Engine->>GH: git clone --bare --filter=blob:none --no-tags --single-branch
            end
            Engine->>GitCache: git log, ls-tree snapshots, name-status diffs, rev-list delta
        end

        Engine-->>API: RawGitHubDataset (repo.private === false)
        API->>Engine: runEditorialDiscovery(dataset)
        API->>DiscRepo: saveAll(owner, repo, catalog.discoveries) -> DISC-NNN.json
        API->>Engine: generateStoryBookFromLiveGitHub(dataset) + applyLivingBookState(newBook, existingCachedBook, dataset)
        API->>BookRepo: save(owner, repo, book) -> <owner>__<repo>.json
        API-->>SPA: 200 { book, discoveriesCount }
    end
```

---

## Error Handling & Explicit Fallback Policy

If GitHub returns `404` (`NOT_FOUND`), `429` (`RATE_LIMITED`), or a network error (`503`):
- The backend **never** silently substitutes curated demo data.
- It returns `{ error, code, owner, repo, hasIllustrativeFallback: boolean }`.
- Only when the user explicitly clicks the fallback option in the UI does the SPA re-send `POST /api/books/analyze` with `useIllustrativeFallback: true`.

---

## Discovery Entity CRUD Endpoints (Public Repos)

Each discovery is persisted as an independent `DISC-NNN.json` file under `.cache/discoveries/<owner>__<repo>/` via `DiscoveryEntityStore`:

| Endpoint | Behavior |
|---|---|
| `GET /api/books` | Lists curated previews merged with cached live books (live analyses take precedence). |
| `GET /api/books/:owner/:repo` | Returns cached live book, or curated fallback if available, else `404`. |
| `GET /api/books/:owner/:repo/discovery` | Runs live discovery against GitHub and persists all `DISC-NNN` entities. |
| `GET /api/books/:owner/:repo/discoveries` | Lists persisted `DISC-NNN` entities for the repository. |
| `GET /api/books/:owner/:repo/discoveries/:discoveryId` | Fetches one discovery entity (`400` on invalid ID, `404` if missing). |
| `PATCH /api/books/:owner/:repo/discoveries/:discoveryId` | Updates `status`, `approved_for_writing`, or `chapter_recommendation` (validated via Zod). |
