# 06 — Deterministic Engine Deep-Dive (File-by-File Study Guide)

> **Purpose:** Visual walkthrough of the **5 core TypeScript files** that power the 100% deterministic (zero-LLM) editorial engine — designed so you can read each diagram alongside its source file and sibling `.test.ts` file.

---

## How All 5 Core Files Connect

![Deterministic Engine — How the 5 Core Files Connect](./diagrams/06-engine-5-files-overview.png)

---

## 1. `server/editorial/planningEngine.ts` *(131 lines — best starting file)*

- **Concepts:** Perspective-weighted ranking (`scores.total + rel * 3`), Set-based URL overlap deduplication (`> 40%` merged as supporting context), and dynamic chapter ceiling (`12`).
- **Read code:** [`server/editorial/planningEngine.ts`](../../server/editorial/planningEngine.ts)

![File 1 — planningEngine.ts](./diagrams/07-file-planning-engine.png)

---

## 2. `server/editorial/qualityGate.ts` *(193 lines)*

- **Concepts:** Deterministic 5-dimension audit (`0–100`), regex anti-cliché guards (`GENERIC_FILLER_PATTERNS`), 30-day temporal concentration detection on multi-year repos, and cross-chapter URL overlap verification.
- **Read code & tests:** [`server/editorial/qualityGate.ts`](../../server/editorial/qualityGate.ts) · [`qualityGate.test.ts`](../../server/editorial/qualityGate.test.ts)

![File 2 — qualityGate.ts](./diagrams/08-file-quality-gate.png)

---

## 3. `server/editorial/livingBookEngine.ts` *(Incremental Editions + Blob SHA Drift)*

- **Concepts:** Idempotent re-indexing at identical `headSha`, incremental `Edition N+1` changelogs, and mechanical **Git Blob SHA tracking** (`trackedBlobShas`) to flag `changedKeyFiles` and `affectedChapters`.
- **Read code & tests:** [`server/editorial/livingBookEngine.ts`](../../server/editorial/livingBookEngine.ts) · [`livingBookEngine.test.ts`](../../server/editorial/livingBookEngine.test.ts)

![File 3 — livingBookEngine.ts](./diagrams/09-file-living-book-engine.png)

---

## 4. `server/editorial/causalGraph.ts` *(393 lines)*

- **Concepts:** Precedence-ordered `#NNN` regex extraction (`revert > supersedes > fix > reference`), BFS connected-component arc construction, and strict epistemic separation between direct links (`verifiedDirect: true`) and chronological subsystem sequence (`verifiedDirect: false`).
- **Read code & tests:** [`server/editorial/causalGraph.ts`](../../server/editorial/causalGraph.ts) · [`causalGraph.test.ts`](../../server/editorial/causalGraph.test.ts)

![File 4 — causalGraph.ts](./diagrams/10-file-causal-graph.png)

---

## 5. `server/github/gitArchiveAdapter.ts` & `server/editorial/discoveryEngine.ts`

- **Concepts:** Blobless Git archaeology (`git clone --bare --filter=blob:none`, zero file blobs downloaded), quarterly `ls-tree` language shifts, `--name-status --find-renames=60%` structural diffs, deterministic detectors, and the 7-dimension `0–35` scorecard with `evidenceStrength` gating (`DISC-NNN`).
- **Read code & tests:** [`gitArchiveAdapter.ts`](../../server/github/gitArchiveAdapter.ts) · [`gitArchiveAdapter.test.ts`](../../server/github/gitArchiveAdapter.test.ts) · [`discoveryEngine.ts`](../../server/editorial/discoveryEngine.ts) · [`discoveryEngine.test.ts`](../../server/editorial/discoveryEngine.test.ts)

![File 5 — gitArchiveAdapter.ts & discoveryEngine.ts](./diagrams/11-file-git-archive-and-discovery.png)
