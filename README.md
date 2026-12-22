# Codebooks — The Developer Library

> **A lifetime in repositories.** Turn any GitHub repository into an interactive, evidence-backed engineering book — built on a **100% deterministic 4-level editorial core** with an **optional guarded Narrative Edition (One-Shot LLM)** layer.

**Live:** [codebooks.dev](https://codebooks.dev) · **License:** MIT

![Codebooks — Architecture Overview](docs/architecture/diagrams/00-system-overview.png)

**Codebooks** is an **MIT-licensed Open Source Core** that inspects real repository artifacts (GitHub REST/Search API + Blobless Git Archive + Stack & Code Inspector) and runs a **4-level deterministic Editorial Intelligence pipeline** to produce bilingual (**English** & **Português BR**) engineering books you can explore on a personal shelf and read in **Dual Editorial Reader**, **3D Flipbook**, **PDF**, or **Markdown** mode.

---

## Key Capabilities

- **4-Level Deterministic Editorial Core (Zero Mandatory API Keys):**
  1. **Hybrid Ingestion & 10 Repository Archetypes** — combines GitHub REST & Search API (metadata, README, manifests, docs, sampled source files, PRs, issues, releases) with a **Blobless Git Archive** (`--filter=blob:none`) and classifies repositories across 10 engineering archetypes (from full-stack apps and AI agent harnesses to systems engines, coding challenges, and curated collections).
  2. **Discovery & Causal Graph** — connects issues, PRs, commits, and releases via typed `#NNN` links (`revert`, `supersedes`, `fix`, explicit references) and subsystem sequences, scoring every candidate across 7 dimensions (`DISC-NNN`).
  3. **Perspective-Aware Planning** — builds distinct **Developer** and **Product / Business** editions with dynamic chapters and overlap deduplication.
  4. **Book Composition, Quality Gate & Living Editions** — generates paired spreads, clickable Table of Contents, Reference Index, a 5-dimension `0–100` Quality Gate, and incremental **Living Book** editions (`Edition 1, 2, …`).
- **Optional Guarded Narrative Edition (One-Shot LLM Layer):**
  - When `LLM_API_KEY` is configured, Codebooks optionally elevates **public** books into a **Narrative Edition** (`✦ Narrative Edition` / `✦ Edição Narrativa`) using **1 single stateless, non-agentic API call** (zero tool loops, zero prompt-injection execution, strict Zod JSON validation).
  - **Evidence stays 100% deterministic:** every link, commit SHA, PR reference, and chapter structure remains locked to verified Git/GitHub evidence — the LLM only rewrites narrative prose and engineering callouts (*Engineering Tip* & *Trade-Off & Watch Out*) in both `EN` and `PT-BR` in one pass.
  - **Hard cost & security guardrails:**
    - Enforces a server-side daily budget circuit breaker (`LLM_DAILY_BOOK_LIMIT`, default `25` fresh books/day) and caches enhanced public books in PostgreSQL (or local `.cache/`) so repeat readers cost `$0`.
    - Instant, zero-downtime fallback to the deterministic engine if the key is omitted, the daily cap is reached, or the provider is unavailable.
    - **Private repositories are strictly excluded** from LLM enhancement — they never leave volatile server RAM.
- **Modern Editorial UI (Dark & Light Themes):**
  - **Home & Discovery:** live Top 25 [GitHub Trending](https://github.com/trending) bookshelf, curated GitHub Collections, `@Profile` public shelf explorer (`/u/:username`), and direct GitHub URL input.
  - **Unified 3D Book Cover & Author Verification:** consistent hardcover cover across closed, 3D opening animation, and open states, plus `.storybook.json` Author Edition customization and verification badge.
  - **Dual Reader & 3D Flipbook:** sticky chapter rail, synchronized bilingual reading (`EN` / `PT-BR`), Margin Notes, **My Footprint** contributor view, client-side PDF export, and Markdown export.
  - **SEO & AEO Ready:** dynamic `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `JSON-LD` (`WebSite` / `TechArticle`), dynamic `/api/og/:owner/:repo.svg` cover cards, and `<noscript>` crawler outlines.
- **Zero-Storage Privacy for Private Repositories:**
  - Optional GitHub OAuth 2.0 sign-in stores access tokens **strictly in server RAM** (`HttpOnly; SameSite=Lax` cookie, plus `Secure` over HTTPS) — never written to disk or SQL.
  - Private repositories require explicit per-book consent, run blobless git analysis inside an ephemeral `os.tmpdir()` cleaned up unconditionally in `finally`, and are **never** persisted to disk, PostgreSQL, or analytics logs.
  - Optional **Redacted Share Links** strip all repository, PR, issue, commit, and file URLs server-side before storing a 24-hour RAM-only read-only snapshot.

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

Public repositories work immediately in 100% deterministic mode without any API keys (up to 60 GitHub API requests/hour unauthenticated).

### Optional `.env` Configuration

Copy `.env.example` to `.env` to configure higher GitHub rate limits, GitHub OAuth, PostgreSQL caching, or the optional Narrative Edition LLM layer:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API server port (defaults to `3001`). |
| `GITHUB_TOKEN` | No | Personal Access Token (public read-only) to raise GitHub REST API rate limits (5,000 req/hr). |
| `GITHUB_OAUTH_CLIENT_ID` | No | GitHub OAuth App Client ID (enables Sign-In & personal bookshelf). |
| `GITHUB_OAUTH_CLIENT_SECRET` | No | GitHub OAuth App Client Secret. Local callback: `http://127.0.0.1:3001/api/auth/github/callback`. |
| `LLM_API_KEY` | No | Optional OpenAI-compatible API key (e.g. Google AI Studio Gemini OpenAI endpoint) to enable **Narrative Edition** for public books. |
| `LLM_MODEL` | No | Model identifier for Narrative Edition (defaults to `gemini-3.5-flash-lite`). |
| `LLM_API_URL` | No | OpenAI-compatible chat completions endpoint (defaults to Google AI Studio Gemini OpenAI endpoint). |
| `LLM_DAILY_BOOK_LIMIT` | No | Hard daily cap of fresh LLM-enhanced books per server day before falling back to deterministic mode (defaults to `25`). |
| `DATABASE_URL` | No | Optional PostgreSQL connection string for production public-book cache & privacy-safe aggregate analytics (omitting it uses local `.cache/` with zero DB dependency). |
| `FRONTEND_ORIGIN` / `API_ORIGIN` | No | Public origin URLs in production (e.g. `https://codebooks.dev`) for OAuth redirects, CORS/CSRF checks, and canonical SEO links. |
| `ANALYTICS_SALT` | No | Random secret salt used to one-way hash session/user identifiers for aggregate analytics (never stores raw handles or PII). |

---

## Scripts

```bash
npm run dev            # Start local API (3001) and Vite dev server (5173) concurrently
npm run typecheck      # TypeScript strict check (tsc --noEmit)
npm test               # Run Vitest unit, editorial, auth, SEO, and E2E test suites
npm run build          # Typecheck + production Vite bundle
npm run audit:trending # Audit top GitHub Trending repos across the deterministic engine
npm run compare:llm    # Generate side-by-side deterministic vs. Narrative Edition Markdown locally
```

---

## Security & Privacy Model

- **Origin & CSRF guard:** The Hono server enforces strict `Origin` validation (`403`), requires `application/json` on `POST`/`PATCH` mutations (`415`), applies strict CSP headers, and protects `/api/books/analyze` with IP rate limiting, single-flight deduplication, and a concurrency semaphore.
- **Public vs. Private storage separation:** Only public repositories are cached (PostgreSQL in production or `.cache/` locally). Private repositories, OAuth tokens, and redacted share links remain strictly in volatile server RAM and are never sent to external LLM providers.
- **Observable budget & health:** `GET /api/health` exposes only aggregate operational counters (`llm: { configured, dailyUsed, dailyLimit }`) without ever leaking credentials or repository contents.

---

## Legal, Trademark & Privacy Disclaimer

- **No Affiliation:** This project is an independent open-source project and is **not affiliated with, endorsed by, or sponsored by GitHub, Inc.** GitHub® is a registered trademark of GitHub, Inc.
- **Automated Editorial Synthesis:** Generated books are automated algorithmic syntheses of repository metadata and commit history. All copyrights and intellectual property rights in analyzed repositories remain exclusively with their respective authors and contributors. Users are responsible for complying with each repository's license when exporting or sharing generated books.
- **Privacy & Private Repositories:** OAuth tokens live strictly in server RAM for the active session and are never persisted to disk. Private repositories require explicit per-book consent, are never cached on disk or sent to LLMs, and client-side PDF export includes URL redaction and optional forensic watermarking. See [SECURITY.md](SECURITY.md) for responsible disclosure.

## License

[MIT](LICENSE) — Copyright (c) 2026 Alexander Soares
