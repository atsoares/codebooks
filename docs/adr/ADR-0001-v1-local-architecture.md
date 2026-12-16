# ADR-0001: Arquitetura Local-First, Page-Flip Sem Scroll e Agente "Rascunho a Lápis" (V1)

- **Status:** `APPROVED` *(Gate #1 aprovado pelo Fundador em 2026-12-15)*
- **Data:** 2026-12-15
- **Escopo:** `brainstorm-gba` V1 (`MVP-01` a `MVP-07`, perfil `express`)
- **Repositório Alvo Verificado (Read-Only):** `C:\engineering-journal` (`JOURNAL_REPO_PATH`)
- **Provedor LLM Definido:** Google Gemini API (`@google/genai` server-side, `GEMINI_API_KEY` + `GEMINI_MODEL` em `.env` gitignored)
- **Documentos-Fonte:** `docs/mvp1-brainstorm.md` (imutável), `docs/02_Brainstorm_GBA_V1_Execution_Plan_and_Agentic_Lab_Handoff.md`

---

## 1. Contexto e Invariantes da V1

A V1 transforma o repositório local `brainstorm-engineer-journal` em um caderno físico pequeno e quadriculado rodando em `localhost`, respeitando invariantes inegociáveis:
1. **Anti-SaaS:** zero dashboards, KPIs, knowledge graph, sidebar administrativa ou banco externo.
2. **Zero scroll interno nas folhas:** documentos `.md` extensos quebram automaticamente em múltiplas páginas folheáveis.
3. **Zero gravação silenciosa:** toda saída do agente passa pelo estado visual **"rascunho a lápis"** e só é gravada no disco ("a tinta") após confirmação explícita do usuário.
4. **Confinamento estrito ao repositório alvo:** leitura/escrita restritas a `JOURNAL_REPO_PATH`, apenas nas 5 pastas existentes (`studies/`, `experiments/`, `articles/`, `videos/`, `reviews/`), sem arquivos temporários sujos que poluam o `git status`.
5. **Estética tátil:** `docs/images/image.jpg` (inspecionada) serve apenas como inspiração visual (papel creme quente, sombra realista na lombada, contraste orgânico entre grafite suave, tinta escura e acentos bordô/terracota), nunca como layout rígido congelado.

---

## 2. Decisões Propostas

### 2.1 Stack Local-First (Frontend + Backend Local)
- **Frontend:** **React 19 + Vite + TypeScript + CSS Tokens / Tailwind CSS**.
  - *Motivo:* leve, instantâneo em `localhost`, sem overhead de SSR (Next.js é desnecessário para app 100% local) e sem frameworks de UI corporativos/SaaS.
- **Backend Local:** **Node.js + TypeScript + Hono (`@hono/node-server`) + Zod**, escutando exclusivamente em `127.0.0.1` (nunca `0.0.0.0`), com proxy via Vite em dev para subir tudo com 1 comando (`npm run dev`).
  - *Motivo:* fronteira limpa para manter `JOURNAL_REPO_PATH`, acesso ao filesystem e API key do LLM **exclusivamente no processo Node local** (zero segredos em `VITE_*` ou bundle do browser).
- **Persistência:** apenas filesystem local (`.md` + Git do repositório alvo) e cor da capa em `localStorage`.

**Trade-off:** dois processos locais coordenados por 1 script npm vs. Next.js monolítico. A separação Vite + Hono reduz acoplamento, acelera testes unitários de segurança no backend e evita complexidade de SSR/App Router desnecessária na V1.

---

### 2.2 Page-Flip Realista + Paginação Automática Sem Scroll (`MVP-02`, `MVP-03`)
- **Animação de Folhear (Page-Flip):** **Engine própria leve em CSS 3D (`rotateY` + sombra dinâmica na lombada e na dobra)** acionada por arraste/clique nas bordas ou cantos da folha, setas do teclado ou pelas 5 abas laterais, com suporte obrigatório a `prefers-reduced-motion`.
  - *Por que não `page-flip` / `react-pageflip` como primeira opção:* bibliotecas baseadas em captura global de ponteiro sobre a página costumam conflitar com digitação livre (`textarea`/edição inline), seleção de texto e clique em ações discretas ("Confirmar / Descartar") dentro da folha. A engine CSS 3D mantém o miolo da folha 100% ergonômico para escrita e leitura, com total controle visual da sombra da lombada e reversibilidade trivial.
- **Paginação Determinística Sem Scroll:**
  1. Parser Markdown em blocos AST (títulos, parágrafos, listas, citações, blocos de código).
  2. Medição determinística de altura em um container offscreen espelhado com as mesmas métricas tipográficas, padding e altura útil da folha quadriculada.
  3. Empacotamento guloso em páginas de altura fixa (`overflow: hidden` garantido):
     - Títulos nunca ficam órfãos no fim da página (*keep-with-next*).
     - Blocos maiores que uma folha (parágrafos muito longos, listas extensas ou blocos de código) são divididos por linha/sentença entre páginas consecutivas para garantir **zero scroll interno em qualquer cenário**.
  4. Recálculo automático via `ResizeObserver` (debounced) se a janela mudar de tamanho.

---

### 2.3 Desenho do Agente "Rascunho a Lápis" e Review Semanal (`MVP-06`, `MVP-07`)
- **Adaptador fino de LLM (`LlmProvider`):** interface única no backend local (`generateStructuredDraft`, `generateWeeklyReview`) implementada com o SDK oficial **Google Gemini (`@google/genai`)**, lendo `GEMINI_API_KEY` e `GEMINI_MODEL` (ex.: `gemini-2.5-flash` por padrão, configurável) exclusivamente do `.env` local (gitignored). Zero chave no frontend.
- **Separação rígida entre Proposta (somente memória) e Gravação (disco):**
  - `POST /api/drafts/entry`: recebe texto livre da folha + lê `./templates/*.template.md` do repositório → retorna proposta estruturada em memória (`section`, `suggestedFilename`, `markdownContent`). **Zero escrita em disco.**
  - `POST /api/drafts/weekly-review`: lê entradas recentes da semana nas 4 pastas de conteúdo + template de review → gera proposta de `reviews/YYYY-Www.md` focada em **raciocínio de decisões tomadas, trade-offs e lacunas de estudo** (prompt bloqueando definições enciclopédicas). **Zero escrita em disco.**
  - `POST /api/entries/commit`: **único endpoint com permissão de escrita em disco**. Exige payload validado (`confirmedByUser: true`, pasta dentro da allowlist de 5 pastas, regex estrita `YYYY-MM-DD-<slug>.md` ou `YYYY-Www.md`, e validação `path.resolve` + `fs.realpathSync` contra path traversal e symlinks externos).
- **Ciclo visual na folha:** Texto livre → clique discreto para estruturar → renderização como **rascunho a lápis** (grafite suave, marcação leve na margem, botões discretos *Confirmar* / *Editar* / *Descartar* na própria folha) → somente após *Confirmar* ocorre o `POST /api/entries/commit` e a transição visual para **tinta definitiva**.

---

## 3. Contrato de Templates Verificado (`C:\engineering-journal\templates\`)
- **Status:** `VERIFICADO (Read-Only em T0.1)`
- **Convenção Estrutural:** Nenhum template usa YAML frontmatter. Todos usam **H1 + metadados em lista de bullets no topo** (`- **Date:** \`YYYY-MM-DD\``, `- **Status:** ...`, etc.) seguidos de seções `##` em Markdown limpo.

| Pasta Alvo | Template Verificado | Naming | Seções-Chave Preservadas pelo Agente |
| :--- | :--- | :--- | :--- |
| `studies/` | `study-note.template.md` | `YYYY-MM-DD-<slug>.md` | Date, Status, Cycle Stage (`READ → WRITE → BUILD → EXPLAIN`), Topic, Source Material, Main Concepts, Handwritten Annotations, Questions, Personal Interpretation, Practical Implications, Related Experiments |
| `experiments/` | `experiment.template.md` | `YYYY-MM-DD-<slug>.md` | Date, Status, Related Study, Boundary Note, Hypothesis, Objective, Environment, Procedure, Expected/Actual Result, Evidence *(nunca fabricada)*, Lessons Learned, Next Experiment |
| `articles/` | `article.template.md` | `YYYY-MM-DD-<slug>.md` | Date, Visibility (`Private Draft` default), Status, Working Title, Main Thesis, Target Audience, Outline, Supporting Evidence, Draft, Related Studies/Experiments |
| `videos/` | `video.template.md` | `YYYY-MM-DD-<slug>.md` | Date, Visibility (`Private Recording` default), Status, Working Title, Main Question, Learning Objective, Script/Outline, Demonstration Plan, Technical References, Lessons |
| `reviews/` | `weekly-review.template.md` | `YYYY-Www.md` | Week Range, Focus Theme, What I Studied, What I Built, **What I Understood** *(raciocínio das decisões)*, **What Remains Unclear** *(lacunas de estudo)*, What I Explained or Wrote, What I Will Do Next |

- **Regra de leitura dinâmica:** o backend lê os arquivos reais em `C:\engineering-journal\templates\*.template.md` em runtime (sem duplicar nem hardcodar templates), respeitando as regras do `README.md` do repositório (nunca copiar artigos inteiros nem segredos/código privado de outros workspaces; manter preenchimento leve e sem burocracia).

---

## 4. Plano de Testes e Verificação (Enforcement das Regras)
| Invariante / Regra | Mecanismo de Verificação |
| :--- | :--- |
| Confinamento em `JOURNAL_REPO_PATH` (sem `..` / symlinks) | Testes unitários no `RepoAccessService` (Vitest) |
| Zero escrita sem confirmação explícita | Testes de integração dos endpoints `/api/drafts/*` vs. `/api/entries/commit` |
| Naming estrito (`YYYY-MM-DD-<slug>.md` e `YYYY-Www.md`) + apenas 5 pastas | Validação Zod + testes unitários negativos/positivos |
| Zero arquivos temporários sujos no `git status` | Teste verificando ausência de artefatos extras nas pastas de conteúdo |
| Zero scroll interno em documentos longos | Testes unitários do paginador + verificação em browser real |
| Zero API key exposta no frontend | Verificação estática (grep `VITE_` / bundle) + revisão independente |

---

## 5. Riscos e Rollback
- **Reversibilidade:** Alta. Como não há banco de dados nem deploy em nuvem na V1, trocar a biblioteca de page-flip ou o provedor de LLM exige alteração isolada em um único módulo (`PageFlipBook` ou `LlmProvider`).
- **Risco principal:** escrita indevida no repositório Git pessoal — mitigado pela separação física dos endpoints de rascunho vs. commit, allowlist das 5 pastas e testes automatizados antes da Fase 4.

---

## 6. Adendo do Fundador (2026-12-16) — Modo 100% Local Sem IA Externa
- **Decisão:** O Fundador optou por **não usar IA externa (`GEMINI_API_KEY` / `@google/genai`) neste momento**, priorizando um frontend tátil 100% local e offline para visualizar e navegar os arquivos de `C:\engineering-journal`.
- **Impacto:** Removida a dependência `@google/genai` e qualquer exigência de API key. Os endpoints `/api/drafts/*` operam exclusivamente com montagem local determinística a partir de `C:\engineering-journal\templates\`, preservando o fluxo "rascunho a lápis" → confirmação "a tinta" sem nenhuma chamada externa.

