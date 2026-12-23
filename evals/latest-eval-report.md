# Editorial Didactic Eval Report (pt-BR)

- **Evaluated At:** 2026-12-23T12:31:16.480Z
- **Books Evaluated:** 7
- **Cohort Average Score:** **53.1/100**
- **Cross-Book Title Overlap:** 12% (Diversity Score: 10/10)

| Repository | Mode | Total | Grade | Titles (/20) | Synthesis (/20) | No-Noise (/20) | Concrete (/15) | Purity (/15) | Diversity (/10) |
|---|---|---:|:---:|---:|---:|---:|---:|---:|---:|
| `atsoares/holidayApi` | deterministic | **77/100** | **B** | 15 | 8 | 20 | 9 | 15 | 10 |
| `basecamp/fizzy` | deterministic | **42/100** | **F** | 10 | 10 | 0 | 12 | 0 | 10 |
| `emyann/repolore` | deterministic | **41/100** | **F** | 0 | 5 | 20 | 6 | 0 | 10 |
| `microsoft/vscode` | deterministic | **42/100** | **F** | 11 | 9 | 0 | 12 | 0 | 10 |
| `reactjs/rfcs` | deterministic | **61/100** | **C** | 9 | 11 | 8 | 12 | 11 | 10 |
| `YudiG12/lofi-lobby` | deterministic | **31/100** | **F** | 0 | 8 | 1 | 12 | 0 | 10 |
| `YudiG12/second-brain-mcp` | deterministic | **78/100** | **B** | 12 | 13 | 16 | 12 | 15 | 10 |

## Detailed Diagnostics & Anti-Patterns

### atsoares/holidayApi — 77/100 (Grade B)
- **Good Patterns:** GOOD-01: Chapters have repository-specific, mental-model-first titles; GOOD-03: Zero bureaucratic log-dumps or trivial chore chains
- **Title Specificity & Book Identity (15/20):**
  - Generic chapter title: "O Espaço do Problema & Identidade Estrutural de holidayApi"

### basecamp/fizzy — 42/100 (Grade F)
- **Anti-Patterns:** ANTI-02: Majority of chapter titles are interchangeable boilerplate; ANTI-01: Bureaucratic log-dump / chore sequence without architectural value; ANTI-03: 7 English engine-glue leak(s) in PT-BR edition
- **Title Specificity & Book Identity (10/20):**
  - Generic chapter title: "The Problem Space & Structural Identity of fizzy"
  - Generic chapter title: "Longitudinal Evolution Across Eras"
  - Generic chapter title: "System Architecture, Dependencies & Module Map"
  - Generic chapter title: "Release Milestones & Product Turning Points (fizzy@60c5be7 → fizzy@67b0ca3)"
  - Generic chapter title: "Collective Stewardship & High-Engagement Debates"
- **Didactic Synthesis & Conclusions (10/20):**
  - Page 13 (p-developer-ch-disc-006-causal-chain) is a raw chronological log without synthesis.
  - Page 17 (p-developer-ch-disc-007-causal-chain) is a raw chronological log without synthesis.
- **Zero Bureaucratic Noise & Log-Dumps (0/20):**
  - Page 13 (p-developer-ch-disc-006-causal-chain): Generic chronological subsystem sequence headline without architectural conclusion (x1)
  - Page 13 (p-developer-ch-disc-006-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
  - Page 14 (p-developer-ch-disc-006-causal-implications): Repetitive causal-disclaimer glue ("followed commit ... not proven direct causation") (x1)
  - Page 17 (p-developer-ch-disc-007-causal-chain): Generic chronological subsystem sequence headline without architectural conclusion (x1)
  - Page 17 (p-developer-ch-disc-007-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
- **Target Language Purity (0/15):**
  - Page 12 (p-developer-ch-disc-006-body) leaked English glue matching /\bUnknown \/ Limitation:/i
  - Page 13 (p-developer-ch-disc-006-causal-chain) leaked English glue matching /\bfollowed commit\b/i
  - Page 14 (p-developer-ch-disc-006-causal-implications) leaked English glue matching /\bfollowed commit\b/i
  - Page 14 (p-developer-ch-disc-006-causal-implications) leaked English glue matching /\bchronological sequence, not proven direct causation\b/i
  - Page 17 (p-developer-ch-disc-007-causal-chain) leaked English glue matching /\bfollowed commit\b/i

### emyann/repolore — 41/100 (Grade F)
- **Good Patterns:** GOOD-03: Zero bureaucratic log-dumps or trivial chore chains
- **Anti-Patterns:** ANTI-02: Majority of chapter titles are interchangeable boilerplate; ANTI-03: 8 English engine-glue leak(s) in PT-BR edition
- **Title Specificity & Book Identity (0/20):**
  - Generic chapter title: "The Problem Space & Structural Identity of repolore"
  - Generic chapter title: "System Architecture, Dependencies & Module Map"
  - Generic chapter title: "Release Milestones & Product Turning Points (v0.3.3 → v0.4.7)"
- **Target Language Purity (0/15):**
  - Page 6 (p-developer-ch-disc-005-body) leaked English glue matching /\bEvidence & Investigation Outline\b/i
  - Page 6 (p-developer-ch-disc-005-body) leaked English glue matching /\bWhat Remains Unknown:/i
  - Page 6 (p-developer-ch-disc-005-body) leaked English glue matching /\bDirect Evidence:/i
  - Page 8 (p-developer-ch-disc-006-body) leaked English glue matching /\bEvidence & Investigation Outline\b/i
  - Page 8 (p-developer-ch-disc-006-body) leaked English glue matching /\bWhat Remains Unknown:/i

### microsoft/vscode — 42/100 (Grade F)
- **Anti-Patterns:** ANTI-01: Bureaucratic log-dump / chore sequence without architectural value; ANTI-03: 10 English engine-glue leak(s) in PT-BR edition
- **Title Specificity & Book Identity (11/20):**
  - Generic chapter title: "O Espaço do Problema & Identidade Estrutural de vscode"
  - Generic chapter title: "Evolução Longitudinal Através das Eras"
  - Generic chapter title: "Arquitetura do Sistema, Dependências & Mapa de Módulos"
  - Generic chapter title: "Curadoria Coletiva & Debates de Alto Engajamento"
  - Generic chapter title: "Marcos de Release & Pontos de Virada do Produto (1.143.0 → 1.151.1)"
- **Didactic Synthesis & Conclusions (9/20):**
  - Page 13 (p-developer-ch-disc-007-causal-chain) is a raw chronological log without synthesis.
  - Page 17 (p-developer-ch-disc-008-causal-chain) is a raw chronological log without synthesis.
  - Page 27 (p-developer-ch-disc-006-causal-chain) is a raw chronological log without synthesis.
- **Zero Bureaucratic Noise & Log-Dumps (0/20):**
  - Page 13 (p-developer-ch-disc-007-causal-chain): Generic chronological subsystem sequence headline without architectural conclusion (x1)
  - Page 13 (p-developer-ch-disc-007-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
  - Page 14 (p-developer-ch-disc-007-causal-implications): Repetitive causal-disclaimer glue ("followed commit ... not proven direct causation") (x1)
  - Page 17 (p-developer-ch-disc-008-causal-chain): Generic chronological subsystem sequence headline without architectural conclusion (x1)
  - Page 17 (p-developer-ch-disc-008-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
- **Target Language Purity (0/15):**
  - Page 12 (p-developer-ch-disc-007-body) leaked English glue matching /\bUnknown \/ Limitation:/i
  - Page 13 (p-developer-ch-disc-007-causal-chain) leaked English glue matching /\bfollowed commit\b/i
  - Page 14 (p-developer-ch-disc-007-causal-implications) leaked English glue matching /\bfollowed commit\b/i
  - Page 14 (p-developer-ch-disc-007-causal-implications) leaked English glue matching /\bchronological sequence, not proven direct causation\b/i
  - Page 17 (p-developer-ch-disc-008-causal-chain) leaked English glue matching /\bfollowed commit\b/i

### reactjs/rfcs — 61/100 (Grade C)
- **Anti-Patterns:** ANTI-02: Majority of chapter titles are interchangeable boilerplate; ANTI-01: Bureaucratic log-dump / chore sequence without architectural value; ANTI-03: 1 English engine-glue leak(s) in PT-BR edition
- **Title Specificity & Book Identity (9/20):**
  - Generic chapter title: "The Problem Space & Structural Identity of rfcs"
  - Generic chapter title: "Paths Explored & Proposals That Never Shipped"
  - Generic chapter title: "Longitudinal Evolution Across Eras"
  - Generic chapter title: "System Architecture, Dependencies & Module Map"
  - Generic chapter title: "Collective Stewardship & High-Engagement Debates"
- **Zero Bureaucratic Noise & Log-Dumps (8/20):**
  - Page 11 (p-developer-ch-disc-006-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
  - Page 19 (p-developer-ch-disc-004-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
  - Page 23 (p-developer-ch-disc-005-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
- **Target Language Purity (11/15):**
  - Page 10 (p-developer-ch-disc-006-body) leaked English glue matching /\bUnknown \/ Limitation:/i

### YudiG12/lofi-lobby — 31/100 (Grade F)
- **Anti-Patterns:** ANTI-02: Majority of chapter titles are interchangeable boilerplate; ANTI-01: Bureaucratic log-dump / chore sequence without architectural value; ANTI-03: 4 English engine-glue leak(s) in PT-BR edition
- **Title Specificity & Book Identity (0/20):**
  - Generic chapter title: "O Espaço do Problema & Identidade Estrutural de lofi-lobby"
  - Generic chapter title: "Arquitetura do Sistema, Dependências & Mapa de Módulos"
  - Generic chapter title: "Evolução Longitudinal Através das Eras"
  - Generic chapter title: "Curadoria Coletiva & Debates de Alto Engajamento"
  - Generic chapter title: "Caminhos Explorados & Propostas que Nunca Foram Lançadas"
- **Didactic Synthesis & Conclusions (8/20):**
  - Page 11 (p-developer-ch-disc-002-causal-chain) is a raw chronological log without synthesis.
- **Zero Bureaucratic Noise & Log-Dumps (1/20):**
  - Page 11 (p-developer-ch-disc-002-causal-chain): Generic chronological subsystem sequence headline without architectural conclusion (x1)
  - Page 11 (p-developer-ch-disc-002-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
  - Page 12 (p-developer-ch-disc-002-causal-implications): Repetitive causal-disclaimer glue ("followed commit ... not proven direct causation") (x1)
  - Page 18 (p-developer-ch-disc-003-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
- **Target Language Purity (0/15):**
  - Page 11 (p-developer-ch-disc-002-causal-chain) leaked English glue matching /\bfollowed commit\b/i
  - Page 12 (p-developer-ch-disc-002-causal-implications) leaked English glue matching /\bfollowed commit\b/i
  - Page 12 (p-developer-ch-disc-002-causal-implications) leaked English glue matching /\bchronological sequence, not proven direct causation\b/i
  - Page 17 (p-developer-ch-disc-003-body) leaked English glue matching /\bUnknown \/ Limitation:/i

### YudiG12/second-brain-mcp — 78/100 (Grade B)
- **Good Patterns:** GOOD-03: Zero bureaucratic log-dumps or trivial chore chains
- **Title Specificity & Book Identity (12/20):**
  - Generic chapter title: "O Espaço do Problema & Identidade Estrutural de second-brain-mcp"
  - Generic chapter title: "Arquitetura do Sistema, Dependências & Mapa de Módulos"
- **Zero Bureaucratic Noise & Log-Dumps (16/20):**
  - Page 13 (p-developer-ch-disc-004-causal-chain): Repetitive "chronological sequence in <dir>" dump (x1)
