# Editorial Engine Eval Skill — Evolution Ledger

Append-only log of recurring eval runs, signal precision audits, archetype/hybrid discoveries, and refinements to `.agents/skills/editorial-engine-eval/SKILL.md` and `scripts/evalCohort.ts`.

---

## Format

```markdown
### YYYY-MM-DD — <Cohort / Trending Run>
- **Repos Evaluated:** N succeeded / M total · **Avg Didactic Score:** XX/100 · **Title Overlap:** XX%
- **Archetype / Hybrid Findings:** ...
- **Skill / CLI Self-Audit:** (false positives, missed signals, rubric blind spots)
- **Proposed Next Upgrades:** ...
```

### 2026-12-25 — Obsidian (10) + T3 (7) + Agentic Engineering Top 10 Cohort
- **Repos Evaluated:** 27/27 succeeded · **Avg Didactic Score:** 75.4/100 · **Title Overlap:** 41% (Diversity 5/10) · **Language Purity:** 15/15 (0 PT-BR leaks)
- **Archetype / Hybrid Findings:**
  - **Misclassification bug:** `skills_or_plugin_registry` (`skill_manifests >= 3`) currently fires before `ai_agent_harness` without checking code-vs-skill ratio, hijacking `pingdotgg/t3code`, `All-Hands-AI/OpenHands`, `cline/cline`, and `modelcontextprotocol/servers`.
  - **False positive:** `pingdotgg/uploadthing` triggered `ai_agent_harness` via Playwright test dependency + `tools/` folder.
  - **Missed skill registry:** `addyosmani/agent-skills` fell back to `collaborative_product`.
  - **Validated new primary archetype candidates (≥3 repos):** `starter_template` (4 repos: `create-t3-app`, `create-t3-turbo`, `obsidian-sample-plugin`, `kepano-obsidian`) and `open_spec_or_theme` (4+ repos: `jsoncanvas`, `flexoki`, `obsidian-minimal`).
  - **Strong Hybrid candidate:** `ai_agent_harness + skills_or_plugin_registry` (appears in 6+ coding agents & harnesses that bundle their own `SKILL.md` libraries).
- **Book Quality Bottlenecks:**
  - Generic release chapter title `"Marcos de Release & Pontos de Virada do Produto (...)"` drives 41% cross-book title overlap.
  - `ANTI-01` (`Sequência cronológica em <dir>`) still fires on 4+ books (notably `anthropics/skills` 0/20 No-Noise).
- **Skill / CLI Self-Audit:**
  - **Bug fixed in `scripts/evalCohort.ts`:** GitHub repo redirects (`kepano/obsidian-skills` → `obsidianmd/obsidian-skills`, `All-Hands-AI/OpenHands` → `OpenHands/OpenHands`, `affaan-m/everything-claude-code` redirect) caused `evalByRepo` lookup mismatch (`0/100` in table). Fixed to match on canonical `book.owner/book.repo`.
  - **Next CLI refinement:** De-duplicate redirected repos automatically and emit a `redirectedFrom` note in the scorecard.
- **Proposed Next Upgrades:**
  1. Fix `skills_or_plugin_registry` vs `ai_agent_harness` precedence + code-ratio guard in `server/editorial/repositoryArchetype.ts`.
  2. Add optional `secondaryLens` (Hybrid Archetype Composition) to `RepositoryArchetypeProfile`.
  3. Add `starter_template` and `open_spec_or_theme` archetypes + specialize release chapter titles to cut 41% overlap down to <20%.

### 2026-12-25 (v2) — Post-Upgrade Re-Eval (Hybrid Lenses + 2 New Archetypes + Release Title & Causal Fix)
- **Repos Evaluated:** 27/27 succeeded (all redirected repos matched cleanly) · **Avg Didactic Score:** **76.3/100** (+0.9 avg, with **0 books < 70/100**; `anthropics/skills` 63→81, `obra/superpowers` 67→77, `claude-code` 84) · **Title Specificity:** **20/20 on 27/27 books** · **ANTI-01:** 4x → 2x
- **Archetype / Hybrid Delta:**
  - `starter_template` (4 repos): `kepano-obsidian`, `obsidian-sample-plugin`, `create-t3-app`, `create-t3-turbo`.
  - `open_spec_or_theme` (2 repos): `obsidian-minimal` (QG 80→100), `jsoncanvas`.
  - Fixed false positive (`uploadthing` → `collaborative_product`) and false negative (`addyosmani/agent-skills` → `skills_or_plugin_registry`, QG 80→100).
  - Native Hybrid (`skills_or_plugin_registry + ai_agent_harness`) active on 10 repos.
- **New Findings for Next Iteration:**
  1. `codeFiles.length >= 20` in `isCodeDominatedAgentRuntime` was too high for sampled `treePaths`, so `t3code`, `OpenHands`, and `cline` still landed in `skills_or_plugin_registry` primary instead of `ai_agent_harness` primary.
  2. Cross-book Title Overlap rose 41%→49% (Diversity 3/10) because the new release/archetype title templates still share the same structural words across homogeneous cohorts; injecting domain/subsystem nouns into chapter titles will unlock +6–7 pts across the entire cohort (~83/100 avg).
- **Skill / CLI Self-Audit:**
  - Fixed `detectCandidateLenses` in `scripts/evalCohort.ts` to filter out `lens.id === primary.id` (avoiding `starter_template + starter_template`).
