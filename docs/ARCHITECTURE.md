# Architecture — Open Source Core & Cloud-Ready Boundaries

This repository contains the **MIT-licensed Open Source Core** of the GitHub Project Storybook: a tactile 3D Flipbook reader and a 4-level deterministic Editorial Intelligence pipeline that transforms public GitHub repositories into structured, traceable books.

## Layered Architecture

1. **Application Core (`server/core/`, `server/editorial/`, `server/github/githubClient.ts`, `server/github/bookGenerator.ts`, `server/github/urlParser.ts`)**
   - Storage-agnostic, auth-agnostic, and free of any Cloud or filesystem-specific coupling.
   - Public barrel entrypoint: [`server/core/index.ts`](../server/core/index.ts).
   - Storage contracts: [`BookRepository` and `DiscoveryRepository`](../server/core/repositories.ts) (sync or async `Promise` compatible).
   - GitHub ingestion: [`fetchLiveGitHubDataset(owner, repo, { authToken, fetchImpl })`](../server/github/githubClient.ts) accepts an injectable `authToken` (local PAT, OAuth token, or ephemeral GitHub App installation token).
   - 4-level deterministic pipeline:
     1. **Repository Intelligence** (`githubClient.ts`) — metadata, README, root modules, manifest (`package.json`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `CMakeLists.txt`), `ARCHITECTURE.md`/`CONTRIBUTING.md`, `CHANGELOG.md`, `docs/`, high-signal PRs, issues, commits, releases, contributors.
     2. **Editorial Discovery & Evaluation** (`discoveryEngine.ts`) — 7-dimension 0–35 scoring, strict `evidenceStrength` gate, 5-stage lifecycle (`DISC-NNN`).
     3. **Editorial Planning** (`planningEngine.ts`) — perspective-aware chapter selection & deduplication.
     4. **Book Composition & Quality Gate** (`bookComposer.ts`, `qualityGate.ts`) — Opening, clickable TOC, Reader Orientation, Archive Scope, varied chapter layouts, Closing Reflection, and Reference Index verified against 5 deterministic quality dimensions.

2. **Local Adapters (`server/index.ts`, `server/github/cacheStore.ts`, `server/editorial/discoveryStore.ts`)**
   - `BookCacheStore` implements `BookRepository` over `.cache/github-books/*.json`.
   - `DiscoveryEntityStore` implements `DiscoveryRepository` over `.cache/discoveries/<owner>__<repo>/DISC-NNN.json`.
   - `createApp(options)` accepts custom `bookRepository`, `discoveryRepository`, and `resolveGitHubToken` so future Cloud/Enterprise services can plug in Postgres/R2/OAuth/GitHub App adapters without modifying the Application Core.

3. **Editorial Flipbook Reader (`src/`)**
   - Consumes the standardized, multilingual-ready `StoryBook` contract (`src/types/storybook.ts`) without knowing how repository data was fetched or stored.
   - Core experiences: Developer Library (Dark Gallery + theme architecture), Project Book Cover, 3D centered Open/Close + `StPageFlip` Flipbook with clickable TOC thumbing and in-page collapsible Post-It perspective notes, and My Footprint.

## Future Cloud / Enterprise Boundary (Separate Private Repository)

Future commercial capabilities (hosted multi-tenant DB/RLS, Stripe billing, GitHub App private repo sync, Living Books scheduler, managed LLM editorial authoring + evals, Team RBAC/SSO) live in a **separate private repository** that imports the MIT Core as a clean dependency without modifying Core modules.
