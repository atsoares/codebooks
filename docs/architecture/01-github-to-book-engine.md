# 01 — GitHub-to-Book Engine (4-Level Deterministic Pipeline)

The engine transforms a real GitHub repository into a structured, dual-perspective (`developer` and `product`) **`StoryBook`** with **zero LLM calls** — every chapter, claim, and citation is deterministically derived from verifiable repository artifacts and scored by an automated Quality Gate.

---

## End-to-End Pipeline

![GitHub-to-Book Engine — 4-Level Deterministic Pipeline](./diagrams/01-github-to-book-engine.png)

```mermaid
flowchart TD
    Input["GitHub URL (owner/repo)"] --> Parse["urlParser.ts: validate & normalize URL"]
    Parse --> L1

    subgraph L1["Level 1 — Repository Intelligence (githubClient.ts + gitArchiveAdapter.ts)"]
        REST["GitHub REST & Search API (metadata, README, manifests, docs, PRs, issues, commits, releases, contributors, anchor & unmerged comments)"]
        Git["Blobless Git Archive (git clone --bare --filter=blob:none: full timeline, quarterly tree snapshots, language shifts, structural diffs/renames/deletions, author subsystems)"]
        REST --> Dataset["RawGitHubDataset"]
        Git --> Dataset
    end

    Dataset --> L2

    subgraph L2["Level 2 — Discovery & Evaluation (discoveryEngine.ts + causalGraph.ts)"]
        CG["Causal Graph (T15): #NNN fixes, reverts, supersedes, references & subsystem sequences"]
        Det["Deterministic Detectors: origins, architecture, migrations, incidents, renames, deletions, unmerged PRs, releases, debates"]
        Score["7-Dimension Scoring (0–35) + evidenceStrength Gate + 5-Stage Lifecycle (DISC-NNN)"]
        CG --> Det --> Score --> Catalog["EditorialDiscoveryCatalog + NarrativeMap"]
    end

    Catalog --> L3

    subgraph L3["Level 3 — Editorial Planning (planningEngine.ts)"]
        DevPlan["Developer Plan (weighted by developer relevance)"]
        ProdPlan["Product / Business Plan (weighted by product relevance)"]
        Dedup["URL Overlap Deduplication (>40% overlap merged as supporting discovery, ceiling: 12 chapters)"]
        DevPlan --> Dedup
        ProdPlan --> Dedup
    end

    Dedup --> L4

    subgraph L4["Level 4 — Book Composition & Quality Gate (bookComposer.ts + qualityGate.ts)"]
        Compose["composePerspectiveEdition(): Front Matter + Dynamic Chapter Pages + Closing Reflection + Round-Robin Reference Index"]
        QG["evaluateBookQuality(): 5 Dimensions (Research, Technical, Educational, Editorial, Traceability) -> Score 0–100"]
        Compose --> QG
    end

    QG --> Living["livingBookEngine.ts: applyLivingBookState() (Edition N, previousHeadSha..HEAD delta, Closing Changelog)"]
    Living --> Output["Final StoryBook (developer + product editions + qualityReport + livingBook)"]
```

---

## Stage-by-Stage Breakdown

### Level 1 — Repository Intelligence (`server/github/githubClient.ts` & `gitArchiveAdapter.ts`)
1. **GitHub REST & Search API (`fetchLiveGitHubDataset`):**
   - Fetches repo metadata, languages, README, root tree, manifests (`package.json`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `CMakeLists.txt`, `Gemfile`), `ARCHITECTURE.md` / `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/`, proposals/RFCs, releases, and contributors.
   - Runs **stratified longitudinal sampling** (early, mid, and recent commits/PRs) plus targeted Search API queries for renames, deliberate deletions, multi-year migrations, and incidents/postmortems.
   - Fetches substantive non-bot human comments from top anchor PRs/issues and closing rationale comments from closed unmerged PRs.
2. **Blobless Git Archive (`analyzeGitArchive`):**
   - Runs `git clone --bare --filter=blob:none --no-tags --single-branch` (or `fetch` on cached public repos) so **zero file blobs** are downloaded.
   - **Pass A (`git log --no-merges`):** Full commit timeline (`headSha`, `totalCommits`, `firstCommitDate`, `latestCommitDate`), plus exact incremental delta (`git rev-list --count previousHeadSha..HEAD`) when updating an existing Living Book.
   - **Tree Snapshots (`git ls-tree -r --name-only`):** Stratified chronological snapshots to detect language/extension shifts across quarters.
   - **Pass B (`git log --name-status --find-renames=60%`):** Structural checkpoints, renames, deletions, and contributor-to-subsystem affinity profiles.
   - **Graceful Degradation:** If `git` fails or times out, `gitArchive` returns `null`, the pipeline continues seamlessly with REST data, and records the limitation transparently.

### Level 2 — Editorial Discovery & Causal Graph (`server/editorial/discoveryEngine.ts` & `causalGraph.ts`)
- **Causal Graph (`buildRepositoryCausalGraph`):** Connects issues, PRs, commits, and releases via typed `#NNN` links (`revert_chain` > `supersedes` > `explicit_fix` > `explicit_reference`) and chronological `subsystem_sequence` links (explicitly marked `verifiedDirect: false` so sequence is never overstated as causation).
- **Detectors:** Evaluates candidate stories across categories: `origins`, `architectural_evolution`, `technical_decisions`, `engineering_challenges`, `product_evolution`, `feature_histories`, and `community_collaboration`.
- **Scoring & Lifecycle:** Scores every candidate `0–35` across 7 dimensions with a strict `evidenceStrength` gate, assigning each item a `DISC-NNN` ID and lifecycle status (`candidate` → `investigating` → `evidence_verified` → `editorial_approved` → `chapter_ready` | `rejected`).

### Level 3 — Editorial Planning (`server/editorial/planningEngine.ts`)
- Filters to verified discoveries (`evidence_verified`, `editorial_approved`, `chapter_ready`).
- Ranks separately for **`developer`** and **`product`** editions (`scores.total + perspectiveRelevance[perspective].score * 3`).
- Places `origins` first (when present), caps at `12` chapters, and merges any candidate with `> 40%` evidence URL overlap into the primary chapter as a supporting discovery.

### Level 4 — Book Composition & Quality Gate (`server/editorial/bookComposer.ts` & `qualityGate.ts`)
- **Composition:** Produces paired left/right spreads: Opening, Reader Orientation, clickable Table of Contents (auto-splitting to 2 pages when needed), Archive Scope, Contributors, varied chapter layouts, Closing Reflection, and a **round-robin deduplicated Reference Index** (up to 10 primary GitHub URLs distributed across all chapters).
- **Quality Gate (`evaluateBookQuality`):** Scores `0–100` across 5 deterministic dimensions:
  1. **Research:** Verified discoveries + documented limitations + 30-day temporal concentration warning on multi-year repos.
  2. **Technical:** Concrete technical artifacts cited (manifests, docs, directories, PRs, commits, releases).
  3. **Educational:** Presence of Reader Orientation, Table of Contents, and structured chapters.
  4. **Editorial:** Unique chapter titles, zero generic filler clichés, zero `> 40%` cross-chapter evidence overlap.
  5. **Traceability:** Valid `https://github.com/` URLs + Reference Index page.

### Incremental Living Book Engine (`server/editorial/livingBookEngine.ts`)
- **First run:** Starts at **Edition 1** with `lastIndexedSha = headSha`.
- **Re-analysis at identical `headSha`:** Idempotent — preserves `editionNumber`.
- **Re-analysis after new commits:** Increments `editionNumber`, computes `newCommitsCount` and `addedChapters`, keeps the last 10 changelog entries, and injects a `Living Edition Changelog` summary into the Closing page of both editions.
