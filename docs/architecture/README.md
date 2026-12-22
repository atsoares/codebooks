# Architecture & System Flows — GitHub Project Storybook

> **Source of Truth:** This folder documents the **implemented** architecture and execution flows of the repository on `main`, expanding on the high-level boundaries in [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) and [`ADR-0002`](../adr/ADR-0002-github-project-storybook.md).

---

## Document Index

| Document | Scope |
|---|---|
| **[01 — GitHub-to-Book Engine](./01-github-to-book-engine.md)** | 4-level deterministic Editorial Intelligence pipeline, Blobless Git Archive, Causal Graph, Quality Gate, and Living Book editions. |
| **[02 — Auth & Sign-In Flow](./02-auth-and-sign-in-flow.md)** | GitHub OAuth 2.0 flow, RAM-only `InMemorySessionStore`, localhost CSRF middleware, and Public Profile Explorer. |
| **[03 — Public Repository Flow](./03-public-repository-flow.md)** | Public repo analysis, local filesystem caching (`.cache/`), incremental refresh, discovery CRUD, and explicit illustrative fallbacks. |
| **[04 — Private Repository & Redacted Share Flow](./04-private-repository-and-redacted-share-flow.md)** | Zero-storage private repository consent boundary, ephemeral temp git analysis, and RAM-only redacted share links. |
| **[05 — Frontend & Reader Architecture](./05-frontend-and-reader-architecture.md)** | SPA state machine (`App.tsx`), 3D hardcover transitions, `StPageFlip` queue, perspective switching, and Markdown export. |
| **[06 — Deterministic Engine Deep-Dive](./06-deterministic-engine-deep-dive.md)** | File-by-file visual study guide for the 5 core deterministic engine files (`planningEngine`, `qualityGate`, `livingBookEngine`, `causalGraph`, `gitArchiveAdapter` & `discoveryEngine`). |

---

## System Overview

![System Architecture Overview](./diagrams/00-system-overview.png)

The project is split into three decoupled layers so the **MIT-licensed Open Source Core** remains storage-agnostic and auth-agnostic:

1. **Editorial Flipbook Reader (`src/`)** — React 19 + Vite SPA consuming the multilingual-ready `StoryBook` contract over local `/api/*` endpoints.
2. **Local API & Adapters (`server/index.ts`, `server/auth/`, `server/github/cacheStore.ts`, `server/editorial/discoveryStore.ts`)** — Hono server bound strictly to `127.0.0.1:3001`, injecting local filesystem repositories for public books and strictly RAM-only stores for OAuth sessions and private shares.
3. **Application Core (`server/core/`, `server/editorial/`, `server/github/`)** — 100% deterministic (zero LLM calls) ingestion, discovery, planning, composition, causal graph, quality gate, and living-edition engine.

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (Vite 127.0.0.1:5173 -> proxy /api)"]
        UI["App.tsx + DeveloperLibrary + ProjectBookCover"]
        Reader["BookOpenCloseStage + StoryFlipBook (StPageFlip) + EditorialPageView"]
        ApiClient["src/lib/storybookApi.ts"]
        UI --> ApiClient
        Reader --> ApiClient
    end

    subgraph Server["Local Hono API (127.0.0.1:3001)"]
        CSRF["Localhost CSRF & JSON Guard (/api/*)"]
        Routes["HTTP Routes (server/index.ts)"]
        CSRF --> Routes

        subgraph AuthRAM["RAM-Only Security Stores (Zero Disk)"]
            Sessions["InMemorySessionStore (OAuth tokens, 8h TTL)"]
            Shares["InMemoryRedactedShareStore (Redacted books, 24h TTL)"]
        end

        subgraph Core["Application Core (Deterministic · MIT)"]
            Parser["urlParser.ts"]
            Ingest["githubClient.ts + gitArchiveAdapter.ts"]
            Discovery["discoveryEngine.ts + causalGraph.ts"]
            Planner["planningEngine.ts"]
            Composer["bookComposer.ts + qualityGate.ts"]
            Living["livingBookEngine.ts"]
            Parser --> Ingest --> Discovery --> Planner --> Composer --> Living
        end

        subgraph LocalDisk["Local Filesystem Adapters (Public Repos Only)"]
            BookCache["BookCacheStore (.cache/github-books/*.json)"]
            DiscStore["DiscoveryEntityStore (.cache/discoveries/*)"]
            GitCache["Bare Blobless Cache (.cache/git/*.git)"]
            Fallbacks["curatedFallbacks.ts (Explicit Opt-In)"]
        end

        Routes --> AuthRAM
        Routes --> Core
        Routes --> LocalDisk
        Ingest -.-> GitCache
    end

    subgraph External["External Services"]
        GH_OAuth["GitHub OAuth (github.com/login/oauth)"]
        GH_API["GitHub REST & Search API (api.github.com)"]
        GH_Git["GitHub Git Smart HTTP (github.com/*.git)"]
    end

    ApiClient --> CSRF
    Routes --> GH_OAuth
    Ingest --> GH_API
    Ingest --> GH_Git
```

---

## Open Source Core vs. Future Cloud Boundary

> **Important:** Cloud/Enterprise features are **not** implemented in this repository. They are kept strictly out of the MIT Core by dependency injection in `createApp(options)` (`bookRepository`, `discoveryRepository`, `resolveGitHubToken`, `sessionStore`, `redactedShareStore`).

```mermaid
flowchart LR
    subgraph OSS["This Repository (MIT Open Source Core)"]
        CorePkg["server/core/index.ts (BookRepository & DiscoveryRepository contracts)"]
        Engine["4-Level Editorial Pipeline + Living Book Engine"]
        LocalApp["Local Hono Server + Filesystem/RAM Adapters + React Reader"]
        CorePkg --> Engine
        LocalApp --> CorePkg
    end

    subgraph FutureCloud["Future Private Cloud Repo (Not Implemented Here)"]
        CloudAdapters["Postgres/RLS + Object Storage + GitHub App + Billing/SSO"]
        CloudAdapters -. "imports as clean dependency" .-> CorePkg
    end
```
