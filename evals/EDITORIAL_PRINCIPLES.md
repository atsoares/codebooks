# Codebooks Editorial Principles (Living Golden Guide)

> Principles extracted from **Assisted Human-in-the-Loop Reviews ("Edit-to-Principle")** and recurring cohort evals.
> Every principle below aims for **O'Reilly technical rigor** combined with **cognitive scaffolding** (low friction for beginners, deep value for senior engineers) **without** collapsing into rigid, repetitive templates.

---

## Seed Principles (`PROPOSED` — awaiting validation via first Assisted Review)

1. **EP-01 — Progressive Depth (Mental Model First, Mechanics Second):**
   - Open complex subsystems with 1–2 direct, conversational sentences establishing *what problem this solves in practice* before introducing file paths, class names, or protocol jargon.
   - Follow immediately with O'Reilly-grade architectural depth (contracts, trade-offs, verified commits/PRs) so senior readers can go deep without fluff.
2. **EP-02 — Cognitive Chunking Without Formulaic Templates:**
   - Break dense blocks into digestible units (short anchor paragraph + concrete evidence/trade-off breakdown), varying rhythm naturally across chapters based on repository archetype rather than stamping identical callout boxes everywhere.
3. **EP-03 — Evidence-Triggered Signaling Only:**
   - Only emit visual callouts (trade-off warning, key insight, common pitfall) when backed by real repository evidence (bug fix PR, explicit invariant, constraint, or debate) — never decorative boilerplate.
4. **EP-04 — Non-Linear Chapter Autonomy:**
   - Each chapter must stand on its own as a reference unit so an experienced engineer can jump straight to a specific subsystem chapter without having read earlier chapters sequentially.
5. **EP-05 — Consistent Authorial Floor (Zero "Rushed Chapter" Variance):**
   - Every chapter must meet a verified minimum bar for concreteness, synthesis, and language purity regardless of archetype.

---

## Human-Validated Principles (Extracted from Golden Diffs)

*(Will be appended after each Assisted Review diff analysis with the user's confirmation.)*

### 2026-12-25 — Human-Validated Principles (Extracted from `atsoares/codebooks` `v4-review.md`)

1. **EP-06 — Visual Flows & Business-to-Tech Bridge (`VALIDATED`):**
   - Use whitespace to render concrete end-to-end visual flows (`→`) whenever possible. Opening with a concise user/business flow (*User → UI → API/Validation → Core Engine → Output*) lets non-specialists grasp the system immediately and see how business steps map to code modules.
2. **EP-07 — Execution Flow Triad (`VALIDATED`):**
   - Never dump raw function chains without context. Separate (1) *what each module/function is responsible for*, (2) *who calls whom*, and (3) *how data passes between them*.
3. **EP-08 — Concise Micro-Examples + "Em Resumo" Anchors (`VALIDATED`):**
   - Keep pages concise (never bloated), but translate dense technical guarantees (like HTTP `401`/`403`, server-side redaction, or SHA-based chapter invalidation) using 2–3 line concrete scenarios + a 1-line **Em resumo** takeaway.
4. **EP-09 — Categorized Runtime Env/Bindings Table (`VALIDATED`):**
   - Group runtime variables/bindings into 3 clear buckets (**Credenciais & Segredos**, **Integração & Rede**, **Execução & Limites**) with explicit epistemic caveat when purpose is inferred from naming.
5. **EP-10 — Archetype-Specific Question Profiles (`VALIDATED`):**
   - The Q1–Q7 software-runtime questions apply to executable apps/harnesses/services; other archetypes (`starter_template`, `open_spec_or_theme`, `skills_or_plugin_registry`, `curated_collection`, `systems_engine`) must ask archetype-native questions.
6. **EP-11 — Narrable Prose, Not Literal Code Dumps (`VALIDATED`):**
   - Avoid pasting raw source code as explanation; produce concise, narrable explanations suitable for reading aloud in a technical walkthrough video, backed strictly by verified code/test/doc facts.
7. **EP-12 — The Highlight, 2–3 Concrete Decisions & Oral Walkthrough Takeaway (`VALIDATED` — from `second-brain-mcp` Narrative review):**
   - Never open every chapter with repetitive cliché similes ("Like a conductor...", "Like a vault...").
   - Structure narrative explanations around: (1) a simple concrete scenario showing *why* the mechanism matters, (2) the 2–3 specific engineering decisions backed by real files/functions, and (3) a concise 1–2 sentence oral takeaway suitable for explaining the design in a technical conversation or video.
