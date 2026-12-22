# Codebooks — The Developer Library

> **A lifetime in repositories.** Transform any GitHub repository into a structured, traceable editorial book — 100% deterministic, zero mandatory LLM keys, localhost-first and cloud-ready.

![Codebooks — Architecture Overview](docs/architecture/diagrams/00-system-overview.png)

**Codebooks** is an **MIT-licensed Open Source Core** that reads real repository artifacts (GitHub REST/Search API + Blobless Git Archive + Stack Inspector) and runs a **4-level deterministic Editorial Intelligence pipeline** to produce dual-perspective books (**Developer** and **Product / Business**) you can browse on a personal shelf and read in 3D Flipbook or Continuous PDF mode.

---

## Key Capabilities

- **4-Level Deterministic Editorial Engine (0 LLM Calls):**
  1. **Hybrid Ingestion** — combines GitHub REST & Search API (metadata, README, manifests, docs, PRs, issues, releases, anchor comments, unmerged PR rationale) with a **Blobless Git Archive** (`--filter=blob:none`, zero file blobs downloaded) for full commit timelines, quarterly language shifts, and structural renames/deletions.
  2. **Discovery & Causal Graph** — connects issues, PRs, commits, and releases via typed `#NNN` links (`revert`, `supersedes`, `fix`, explicit references) and subsystem sequences, scoring every candidate `0–35` across 7 dimensions (`DISC-NNN`).
  3. **Perspective-Aware Planning** — builds distinct **Developer** and **Product / Business** editions (up to 12 dynamic chapters, `> 40%` overlap deduplication).
  4. **Book Composition, Quality Gate & Living Editions** — generates paired spreads, clickable Table of Contents, round-robin Reference Index, a 5-dimension `0–100` Quality Gate, and incremental **Living Book** editions (`Edition 1, 2, …` with `previousHeadSha..HEAD` changelog).
- **Tactile 3D Flipbook Reader:**
  - **Developer Library** (Green Reading Room shelf, GitHub URL input, `@Profile` public shelf explorer without login).
  - **Project Book Cover** + centered 3D open/close transition (`BookOpenCloseStage`).
  - **StoryFlipBook** (`StPageFlip` curl, outer-edge drag, clickable TOC thumbing, live perspective switching, Margin Notes, and Markdown export).
  - **My Footprint** contributor timeline view.
- **Zero-Storage Privacy for Private Repositories:**
  - Optional GitHub OAuth 2.0 sign-in stores access tokens **strictly in server RAM** (8-hour TTL, `HttpOnly; SameSite=Lax` cookie) — never written to disk.
  - Private repositories require explicit consent (`allowPrivateConsent: true`), run blobless git analysis inside an ephemeral `os.tmpdir()` cleaned up unconditionally in `finally`, and are **never** persisted to `.cache/`.
  - Optional **Redacted Share Links** strip all repository, PR, issue, commit, and file URLs server-side before storing a 24-hour RAM-only read-only snapshot (keeping only public contributor profile links).

---

## Architecture & Flow Diagrams

Detailed visual flows (PNG + Mermaid) live in [`docs/architecture/`](docs/architecture/README.md):

| Area | Document |
|---|---|
| **Overview & Core Boundaries** | [`docs/architecture/README.md`](docs/architecture/README.md) · [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| **1. GitHub-to-Book Engine (4 Levels)** | [`docs/architecture/01-github-to-book-engine.md`](docs/architecture/01-github-to-book-engine.md) |
| **2. Sign-In (GitHub OAuth 2.0) & `@Profile`** | [`docs/architecture/02-auth-and-sign-in-flow.md`](docs/architecture/02-auth-and-sign-in-flow.md) |
| **3. Public Repository Access & Caching** | [`docs/architecture/03-public-repository-flow.md`](docs/architecture/03-public-repository-flow.md) |
| **4. Private Repos (Zero-Storage) & Redacted Share** | [`docs/architecture/04-private-repository-and-redacted-share-flow.md`](docs/architecture/04-private-repository-and-redacted-share-flow.md) |
| **5. Frontend SPA & 3D Flipbook Reader** | [`docs/architecture/05-frontend-and-reader-architecture.md`](docs/architecture/05-frontend-and-reader-architecture.md) |

---

## Quick Start

### Prerequisites
- **Node.js** 20+
- **Git** (optional — enables Blobless Git Archive analysis; if unavailable, the engine degrades gracefully to GitHub REST API)

### Install & Run Locally

```bash
npm install
npm run dev
```

- **Frontend (Vite):** `http://127.0.0.1:5173`
- **Local API (Hono):** `http://127.0.0.1:3001` (bound strictly to `127.0.0.1`)

Public repositories work immediately without any configuration (up to 60 GitHub API requests/hour unauthenticated).

### Optional `.env` Configuration

Copy `.env.example` to `.env` if you want higher GitHub API rate limits or optional GitHub OAuth sign-in for private repositories:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Local API port (defaults to `3001`). |
| `GITHUB_TOKEN` | No | Optional Personal Access Token to raise public GitHub REST API rate limits (5,000 req/hr). |
| `GITHUB_OAUTH_CLIENT_ID` | No | GitHub OAuth App Client ID (enables Sign-In & My GitHub shelf). |
| `GITHUB_OAUTH_CLIENT_SECRET` | No | GitHub OAuth App Client Secret. Callback URL: `http://127.0.0.1:3001/api/auth/github/callback`. |

---

## Scripts

```bash
npm run dev        # Start local API (3001) and Vite dev server (5173) concurrently
npm run typecheck  # TypeScript strict check (tsc --noEmit)
npm test           # Run Vitest unit, editorial, auth, and E2E test suites
npm run build      # Typecheck + production Vite bundle
```

---

## Security & Privacy Model

- **Localhost-only binding & CSRF guard:** The Hono server binds to `127.0.0.1`, rejects non-localhost `Origin` headers (`403`), and enforces `application/json` on `POST`/`PATCH` mutations (`415`).
- **Public vs. Private storage separation:** Only public repositories are cached locally under `.cache/` (gitignored). Private repositories, OAuth tokens, and redacted share links remain strictly in server RAM.
- **Zero silent fallbacks:** If GitHub is unreachable or rate-limited, the API returns a structured error and only loads curated illustrative previews when the user explicitly opts in.

---

## License

## Legal, Trademark & Privacy Disclaimer

- **No Affiliation:** This project is an independent open-source project and is **not affiliated with, endorsed by, or sponsored by GitHub, Inc.** GitHub® is a registered trademark of GitHub, Inc.
- **Automated Editorial Synthesis:** Generated books are automated algorithmic syntheses of repository metadata and commit history. All copyrights and intellectual property rights in analyzed repositories remain exclusively with their respective authors and contributors. Users are responsible for complying with each repository's license when exporting or sharing generated books.
- **Privacy & Private Repositories:** OAuth tokens live strictly in server RAM for the active session and are never persisted to disk. Private repositories require explicit per-book consent, are never cached on disk, and client-side PDF export includes URL redaction and optional forensic watermarking. See [SECURITY.md](SECURITY.md) for responsible disclosure.

## License

[MIT](LICENSE) — Copyright (c) 2026 Alexander Soares
