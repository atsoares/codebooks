---
name: editorial-engine-eval
description: >-
  Run recurring deterministic evaluations of the Codebooks editorial engine on
  today's GitHub Trending or custom repository cohorts. Classifies archetypes,
  detects hybrid (multi-archetype) compositions and missing archetype gaps,
  scores didactic book quality, proposes engine/collection improvements, and
  self-evaluates to evolve the skill and eval rubric over time.
---

# Editorial Engine Eval & Archetype Discovery Skill

Use this skill whenever the user asks to:
- Evaluate today's **GitHub Trending** repositories against the Codebooks engine.
- Benchmark a custom list or cohort of repositories (e.g., Obsidian, T3, Agentic Engineering).
- Diagnose low book scores, anti-patterns, or cross-book boilerplate overlap.
- Decide whether to add a **new primary archetype** vs. **hybrid archetype composition (Primary + Secondary Lens)**.
- Evolve the eval rubric, CLI heuristics, or curated Collections.

---

## Core Invariants (Never Violate)

1. **Public Repositories Only:** Never run this eval on private repositories or write private repo metadata/tokens to `evals/` or `.cache/`.
2. **Evidence-Only Proposals:** Never propose a new archetype or engine rewrite from intuition alone; back every proposal with real cohort eval metrics (`evals/*.md` / `evals/*.json`).
3. **No Direct Commits to `main`:** Any code, archetype, collection, or skill upgrade resulting from an eval must happen on a feature branch with full verification (`npm run typecheck`, `npm test`, `npm run build`).

---

## Procedure

### Step 1 — Run the Deterministic Cohort Eval CLI

Choose the mode matching the user's request:

- **Daily GitHub Trending (default 10 repos):**
  ```powershell
  npm run eval:cohort -- --trending 10 --lang pt-BR --out trending-eval
  ```
- **Custom comma-separated list:**
  ```powershell
  npm run eval:cohort -- --repos owner/repo1,owner/repo2 --lang pt-BR --out custom-eval
  ```
- **Cohort file (supports `# Group Name` headers):**
  ```powershell
  npm run eval:cohort -- --file evals/cohorts/<cohort>.txt --lang pt-BR --out <cohort>-eval
  ```

*(Note: Live GitHub API fetches require network access. If the sandbox blocks outbound network, re-run only the `npm run eval:cohort` command outside the sandbox while keeping all subsequent analysis/tests inside the sandbox.)*

### Step 2 — Audit Book Quality & Anti-Patterns

Read the generated `evals/<out>.md` report and extract:
1. **Cohort Average Didactic Score** (`/100`) and **Cross-Book Title Overlap** (`%`).
2. **Top Recurring Anti-Patterns:**
   - `ANTI-01` (bureaucratic log-dumps / chore chains)
   - `ANTI-02` (generic boilerplate chapter titles)
   - `ANTI-03` (English engine glue leaking into `pt-BR`)
3. **Lowest-Scoring Books (`< 65/100`):** Identify whether the failure stems from:
   - Missing or misclassified archetype
   - Weak README/metadata extraction
   - Localized template gaps (`server/editorial/ptBrEditorial.ts`)
   - Generic chapter title fallback (`server/editorial/bookComposer.ts`)

### Step 3 — Archetype vs. Hybrid Composition Decision Gate

To prevent **archetype sprawl** (too many narrow, brittle archetypes), apply this strict decision rule:

- **Keep Core Archetypes Orthogonal (~10–14 max):** Only promote a candidate lens to a **new Primary Archetype** in `server/editorial/repositoryArchetype.ts` when ALL three criteria hold:
  1. **Recurrence:** Observed across **≥ 3 distinct public repositories** (across cohorts/trending).
  2. **Objective Structural Signals:** Detectable deterministically via repo topology/manifests/files — never by hardcoded repo names.
  3. **Distinct Didactic Spine:** Requires genuinely different chapter questions/structure than existing archetypes (not just a tweaked title).
- **Prefer Hybrid Composition (`Primary Archetype + Secondary Lens`) when:**
  - A repository genuinely sits at the intersection of two orthogonal concerns (e.g., `ai_agent_harness` + `starter_template`, or `skills_or_plugin_registry` + `open_spec_or_theme`, or `collaborative_product` + `browser_extension`).
  - Blending a secondary lens (1–2 targeted chapters or callout boxes) yields a richer book without multiplying primary archetypes combinatorially.

### Step 4 — Topic-Focused Collection Discovery

When evaluating trending or domain cohorts (especially in fast-moving areas like Agentic Engineering):
- Prefer **focused, concept-specific Collections** (one per key concept/paradigm, e.g. *Agent Skills*, *MCP Servers*, *Agent Harnesses*, *Coding Agents*, *Obsidian Ecosystem*, *T3 Stack*) rather than giant catch-all collections.
- Only recommend adding repos that scored well (or once their archetype gap is fixed) so every book in a Collection delivers a high-signal study experience.

### Step 5 — Self-Evaluation & Skill Evolution Loop

At the end of **every** eval run, audit this skill and `scripts/evalCohort.ts` itself:
1. **Signal Precision:** Did any candidate lens fire false positives or miss an obvious repo category?
2. **Rubric Blind Spots:** Did a genuinely mediocre book score high (rubric too lenient) or a genuinely great book score low (rubric too rigid)?
3. **Log Evolution:** Append a concise, dated entry to `evals/SKILL_EVOLUTION.md` recording:
   - Cohort tested & average score
   - Top 1–3 engine/archetype insights
   - Concrete proposed refinements to `SKILL.md`, `scripts/evalCohort.ts`, or `server/editorial/editorialEval.ts`
4. **Propose Before Mutating:** Present the top ranked engine fixes, archetype/hybrid proposals, and skill refinements to the user for prioritization before editing core engine files.

---

## Mode B — Assisted Human-in-the-Loop Review ("Edit-to-Principle")

Use this mode whenever the user wants to review a generated book directly (e.g., in Obsidian) so their edits and annotations teach the engine general editorial principles:

1. **Export Baseline + Working Review Draft:**
   ```powershell
   npm run eval:draft -- <owner/repo> --lang pt-BR --version v1
   ```
   This writes `evals/reviews/<owner>-<repo>/<version>-baseline.md` (untouched) and `<version>-review.md` (Obsidian-ready with YAML frontmatter and callout tags `[BOM]`, `[DENSO]`, `[RASO]`, `[LINEAR]`, `[TEMPLATE]`).
2. **Semantic Diff Analysis (when user finishes reviewing):**
   - Compare `<version>-baseline.md` vs. `<version>-review.md`.
   - **Never copy literal phrasing into templates.** Instead, infer the underlying *editorial or pedagogical intent* behind each human edit or tag (e.g., progressive disclosure, mental-model opening, non-linear context anchor, removing filler).
   - Present the inferred principles back to the user and **ask for confirmation** ("Did I capture what you meant by these edits?").
3. **Promote Confirmed Principles:**
   - Record confirmed principles in `evals/EDITORIAL_PRINCIPLES.md`.
   - Translate measurable principles into rubric checks (`server/editorial/editorialEval.ts`), engine improvements, and Golden Set regression tests.
   - Re-export `<version+1>-review.md` on the same repository to verify measurable improvement without regression.
