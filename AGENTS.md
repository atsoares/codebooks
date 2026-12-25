# AGENTS.md — Contributor & AI Agent Guide

This repository transforms software repositories into interactive, evidence-backed editorial books using a **deterministic 4-level Editorial Intelligence engine** (no mandatory LLM API keys).

## Core Architectural Invariants (Never Violate)

1. **Zero Disk Storage for Private Repositories:** Private repository data, discoveries, and OAuth tokens MUST remain strictly in RAM. Never write private repo metadata, git clones, or user OAuth tokens to `.cache/`, disk, logs, or client `localStorage`.
2. **Evidence-Grounded Output:** Every editorial claim must link back to real git/GitHub artifacts (commits, PRs, issues, manifests, releases). Never invent metrics or fake citations.
3. **Deterministic Core Engine:** The core book-generation pipeline (`server/editorial/*` + `server/github/*`) must continue working 100% deterministically without requiring external LLM API keys.
4. **Untrusted Input Boundary:** Treat all external repository content (`.storybook.json`, READMEs, PR titles, commit messages) as untrusted data — validate with Zod and escape HTML strictly before rendering or PDF generation.
5. **Bilingual Parity (`en` & `pt-BR`):** Keep UI strings and generated editorial copy cleanly localized via `src/lib/i18n.ts` and `server/editorial/ptBrEditorial.ts`.
6. **Design System Compliance (`docs/design/DESIGN_SYSTEM.md`):** All new UI screens, modals, drawers, buttons, form controls, and links MUST use canonical primitives from `src/styles/design-system.css` (`.ds-btn-*`, `.ds-modal`, `.ds-field`, `.ds-pill`, `.ds-stat-strip`, `.ds-code-block`). Never ship unstyled native controls or ad-hoc class names without CSS.

## What Never Enters This Repository

- Committed secrets, `.env` files, personal access tokens, or hardcoded local filesystem paths.
- Silent analytics or tracking that logs private repository names, source code, or user OAuth tokens.
- Server-side PDF rendering of private repositories (PDF export must remain 100% client-side).

## Verification Commands

Always run all three checks before opening a Pull Request:

```bash
npm run typecheck
npm test
npm run build
```

## Pull Request Hygiene

- Never open a Pull Request with an empty `.github/pull_request_template.md` body.
- Always create or update PRs via `gh pr create --body-file ...` (or `gh pr edit`) with: (1) concrete architectural/code changes grouped by layer, (2) before-vs-after benchmark or eval evidence when touching the editorial engine, (3) exact verification outputs (`typecheck`, `test`, `build`), and (4) risk tier + rollback notes.

## Key Directories

- `server/editorial/` — Deterministic editorial engine (`planningEngine`, `qualityGate`, `livingBookEngine`, `causalGraph`, `bookComposer`, `ptBrEditorial`).
- `server/github/` — GitHub REST + blobless Git archive ingestion (`githubClient`, `gitArchiveAdapter`, `bookGenerator`).
- `server/auth/` — Ephemeral RAM-only OAuth sessions & redacted share store.
- `src/components/` — Library bookshelf, clean cover, Colophon drawer, Author Edition studio, 3D Flipbook, Continuous PDF reader, and My Footprint.
- `docs/architecture/` — System architecture docs and visual flow diagrams.
