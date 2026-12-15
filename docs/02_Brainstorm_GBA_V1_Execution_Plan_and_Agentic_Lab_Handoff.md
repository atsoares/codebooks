# Brainstorm Engineer Journal (`brainstorm-gba`) — V1 Execution Plan & Agentic Lab Handoff

**Documento:** Plano executável da V1 (MVP — Perfil `express`) e contrato de execução para o Agentic Lab (`thzlab`)  
**Data:** 2026-12-15  
**Status:** Pronto para execução da Fase 0 no Agentic Lab (`thzlab`)  
**Público:** Founder e Agentic Lab (`c:\agentic-lab\`)  
**Documento-Fonte (Imutável — Não Modificar Sem Autorização do Fundador):**
- `mvp1-brainstorm.md` — Briefing estruturado da V1 (`MVP-01` a `MVP-07`, direção estética e escopo fechado).
- `images/image.jpg` — Imagem de referência visual (**usar apenas como exemplo/inspiração estética, NÃO como proposta final congelada**): caderno físico aberto em spread de página dupla, papel creme/envelhecido quente com cantos arredondados e sombra realista na lombada central, contraste orgânico entre grafite suave ("rascunho a lápis"), tinta grafite/preta nítida e anotações pontuais em tinta bordô/terracota.

---

## 0. Regra de Ouro de Escopo e Autonomia Técnica (Obrigatória para o Agentic Lab)

1. **Autonomia técnica bem-vinda:** O Agentic Lab **pode e deve propor soluções técnicas melhores** (stack frontend/backend local, biblioteca de *page-flip*, algoritmo de paginação sem scroll, provedor de LLM para o agente de síntese), apresentando opções e trade-offs rápidos na **Fase 0** antes de implementar.
2. **Proibição de expansão silenciosa de produto:** O Agentic Lab **NÃO deve ampliar o produto** (dashboards SaaS, gráficos de KPIs, knowledge graph, sidebar administrativa, banco SQLite/Postgres, cloud, entrada por voz/OCR, ou novas pastas além das 5 existentes) **sem justificar explicitamente a necessidade em relação a `mvp1-brainstorm.md` e a este documento** e obter aprovação do Fundador.
3. **Invariantes Inegociáveis da Experiência e Segurança:**
   - **Zero scroll interno nas folhas:** qualquer documento `.md` longo deve quebrar automaticamente em múltiplas páginas folheáveis.
   - **Zero gravação silenciosa no disco:** toda saída gerada/estruturada pelo agente **DEVE** passar pelo estado visual de **"rascunho a lápis"** na folha e só ser gravada no `.md` ("a tinta") após confirmação explícita do usuário.
   - **Confinamento ao repositório local:** leitura e escrita estritamente confinadas ao caminho configurado do repositório `brainstorm-engineer-journal` (validação `path.resolve` + `realpathSync`, bloqueando `..` e symlinks externos) e **zero arquivos temporários sujos** dentro das pastas de conteúdo que poluam o `git status`.
   - **Referência visual (`docs/images/`):** inspiração tátil/editorial (papel creme quadriculado fino, sombra na lombada, sensação de caderno físico), nunca layout rígido obrigatório.

---

## 1. Síntese da V1 (Vertical Slice `express`)

Transformar o repositório local `brainstorm-engineer-journal` em uma aplicação Web local-first (`localhost`) com estética de **caderno físico pequeno e quadriculado**:

1. **Capa fechada (`MVP-01`):** escolha da cor da capa e abertura animada do caderno.
2. **Interior tátil (`MVP-02` + `MVP-03`):** spread de página dupla em papel creme quadriculado fino, sombra central na lombada, animação realista de folhear páginas e **paginação automática multi-folha sem scroll interno**.
3. **Integração real com o repositório local (`MVP-04` + `MVP-05`):** leitura dos templates em `./templates/` e dos `.md` nas 5 pastas existentes (`studies/`, `experiments/`, `articles/`, `videos/`, `reviews/`), mapeadas em 5 abas/marcadores no caderno.
4. **Entrada livre + Rascunho a Lápis (`MVP-06`):** usuário digita/cola texto livre na folha → agente estrutura conforme o template correspondente e renderiza como **rascunho a lápis** na página → somente após confirmação explícita o visual passa para **"tinta"** e o arquivo `.md` é criado/atualizado no disco.
5. **Review semanal de tomadas de decisão (`MVP-07`):** agente cruza entradas recentes do repositório para propor `reviews/YYYY-Www.md` (também via **rascunho a lápis**), focado em explicar *por que as decisões foram tomadas e quais lacunas de estudo faltam conectar* — nunca glossário enciclopédico.

---

## 2. Recomendações Técnicas Iniciais & Decisões Abertas para a Fase 0

> **Nota:** Recomendações pragmáticas para validar rapidamente na Fase 0 (perfil `express`). O Agentic Lab pode propor alternativa superior com justificativa objetiva.

| Dimensão | Recomendação Inicial | Alternativas para Avaliar na Fase 0 | Ponto de Atenção |
| :--- | :--- | :--- | :--- |
| **Stack Web Local-First** | **React + Vite + TypeScript** (UI tátil do caderno) + **pequeno servidor local Node.js/TypeScript** (Express/Fastify/Hono) para ler/gravar arquivos no `brainstorm-engineer-journal` e chamar o LLM | Next.js local (SSR desnecessário para app 100% local) | Manter chave de API do LLM e acesso ao filesystem **exclusivamente no backend local** (zero secrets no browser) |
| **Page-Flip & Paginação Sem Scroll** | Algoritmo determinístico de medição/quebra de blocos Markdown por altura útil da folha + animação física de virada de folha (ex.: `react-pageflip` / `page-flip` ou CSS 3D/Canvas customizado) | Canvas/WebGL completo (mais caro de manter para edição de texto livre) | Garantir edição/seleção fluida de texto na folha + `prefers-reduced-motion` |
| **Persistência** | **Filesystem local (Markdown + Git)** como fonte única da verdade; apenas preferência de cor da capa em `localStorage` | Nenhum banco externo (proibido na V1) | Escrita atômica (via temp fora das pastas de conteúdo ou `.git`/OS temp) para nunca sujar `git status` |
| **Caminho do Repo Alvo** | Variável de ambiente local `JOURNAL_REPO_PATH` em `.env` (gitignored) apontando para o diretório real de `brainstorm-engineer-journal` | Config JSON local gitignored | Validar existência de `./templates/` e das 5 pastas na inicialização |
| **Provedor de LLM (Agente de Síntese)** | Adaptador fino server-side com API key em `.env` local (ex.: Gemini / OpenAI / Anthropic — escolher o que o Fundador já utiliza) | Modelo local (Ollama) se o Fundador preferir 100% offline | Confirmar provedor na Fase 0; nunca expor API key no frontend |

---

## 3. Plano de Implementação em Milestones (`express` — 5 Fases Enxutas)

### Fase 0 — Alinhamento Técnico Rápido (Sem Burocracia)
| ID | Tarefa | Depende de | Critério de Aceite | Especialista `thzlab` |
| :--- | :--- | :---: | :--- | :--- |
| `T0.1` | Confirmar com o Fundador: (a) caminho local exato do repo `brainstorm-engineer-journal`, (b) provedor/modelo de LLM desejado, e inspecionar `docs/images/image.jpg` apenas como inspiração estética | — | Caminho real verificado (read-only), templates em `./templates/` inspecionados e provedor LLM definido | `solution-architect` |
| `T0.2` | Propor stack local + abordagem de *page-flip* e paginação sem scroll em um ADR curto (`ADR-0001`) | `T0.1` | Decisão clara com trade-offs e plano de testes | `solution-architect` |
| `T0.3` | **Gate do Fundador #1:** Aprovar stack, caminho do repo e provedor LLM | `T0.1`–`T0.2` | Aprovação registrada para iniciar código | Fundador |

### Fase 1 — Caderno Físico Interativo (Capa, Papel Quadriculado, Page-Flip & Paginação)
| ID | Tarefa | Depende de | Critério de Aceite | Especialista `thzlab` |
| :--- | :--- | :---: | :--- | :--- |
| `T1.1` | Bootstrap do app local (frontend + backend local Node/TS, `.env.example`, `.gitignore`) | `T0.3` | App inicia em `localhost` com 1 comando e zero segredos commitados | `frontend-engineer` |
| `T1.2` | Implementar **Estado 1 — Capa Fechada** com seletor de cor da capa (`MVP-01`) e transição de abertura | `T1.1` | Usuário escolhe cor da capa (persistida localmente) e abre o caderno | `frontend-engineer` |
| `T1.3` | Implementar **Estado 2 — Caderno Aberto (Spread)** com papel creme quadriculado fino, sombra na lombada, tipografia editorial/manuscrita e **animação realista de folhear páginas** (`MVP-02`, `MVP-03`) | `T1.2` | Virar páginas por clique/arraste funciona com suavidade; zero elementos de dashboard SaaS | `frontend-engineer` |
| `T1.4` | Implementar **paginação automática multi-folha** para textos Markdown longos (`MVP-03`) | `T1.3` | Documento longo quebra automaticamente em múltiplas páginas folheáveis com **zero scroll interno** | `frontend-engineer` |

### Fase 2 — Integração Read-Only com `brainstorm-engineer-journal` & 5 Abas
| ID | Tarefa | Depende de | Critério de Aceite | Especialista `thzlab` |
| :--- | :--- | :---: | :--- | :--- |
| `T2.1` | Implementar serviço backend de leitura segura do repositório alvo (confinado a `JOURNAL_REPO_PATH`, lendo `./templates/` e os 5 diretórios `studies/`, `experiments/`, `articles/`, `videos/`, `reviews/`) (`MVP-04`) | `T1.1` | Leitura fiel dos `.md` e templates; tentativa de path traversal (`..` / symlink externo) é bloqueada com teste unitário | `db-security-engineer` / `frontend-engineer` |
| `T2.2` | Implementar as **5 abas/marcadores visuais** no caderno mapeadas aos 5 diretórios e conectar o conteúdo real paginado (`MVP-05`) | `T1.4`, `T2.1` | Usuário navega pelas 5 abas e folheia arquivos reais do repositório no caderno | `frontend-engineer` |

### Fase 3 — Entrada Livre, Estado "Rascunho a Lápis" & Review Semanal
| ID | Tarefa | Depende de | Critério de Aceite | Especialista `thzlab` |
| :--- | :--- | :---: | :--- | :--- |
| `T3.1` | Implementar entrada de texto livre diretamente na folha + chamada ao agente backend que aplica o template adequado do repositório (`MVP-06`) | `T2.2` | Usuário cola/digita texto livre e recebe proposta estruturada compatível com `./templates/` | `frontend-engineer` |
| `T3.2` | Implementar **Estado 3 — Rascunho a Lápis vs. Tinta Definitiva** com botões discretos de Confirmar / Descartar na folha + escrita segura em disco (`YYYY-MM-DD-<slug>.md`) somente após confirmação (`MVP-06`) | `T3.1` | Nenhuma escrita no disco antes do clique em Confirmar; ao confirmar, visual muda para tinta e arquivo `.md` é salvo sem sujar `git status` com lixo temporário | `frontend-engineer` / `db-security-engineer` |
| `T3.3` | Implementar **Agente de Review Semanal** (`reviews/YYYY-Www.md`) cruzando entradas da semana com foco em *raciocínio de tomada de decisão e lacunas de estudo* (também via **rascunho a lápis**) (`MVP-07`) | `T3.2` | Proposta semanal evita definições enciclopédicas, explica decisões/lacunas e só grava em `reviews/YYYY-Www.md` após confirmação | `frontend-engineer` |

### Fase 4 — Polimento Estético, Segurança & Validação Final
| ID | Tarefa | Depende de | Critério de Aceite | Especialista `thzlab` |
| :--- | :--- | :---: | :--- | :--- |
| `T4.1` | Testes automatizados (path confinement, bloqueio de escrita sem confirmação, paginação multi-folha, naming `YYYY-MM-DD-<slug>.md` e `YYYY-Www.md`) + verificação visual em browser | `T3.3` | 100% dos testes passando; revisão independente (`qa-verifier` + `security-review`) com zero achados Critical/High | `qa-verifier` |
| `T4.2` | **Gate do Fundador #2:** Testar o caderno ao vivo com o repositório real, validar estética "orgulho de usar" e qualidade do review semanal | `T4.1` | Todos os 3 pontos da Definição de Pronto (`mvp1-brainstorm.md` §3) confirmados pelo Fundador | Fundador |

---

## 4. Decisões que Exigem Aprovação do Fundador (Apenas 2 Gates — Perfil `express`)

1. **Gate #1 (`T0.3`):** Confirmar caminho do repo `brainstorm-engineer-journal`, provedor de LLM, stack proposta e (opcional) imagem de referência corrigida em `docs/images/`.
2. **Gate #2 (`T4.2`):** Validar o caderno funcionando localmente com seu repositório real e aprovar a entrega da V1.

---

## 5. Riscos Técnicos e de Segurança (e Mitigações)

| Risco | Impacto | Mitigação |
| :--- | :---: | :--- |
| **Escrita acidental ou silenciosa no repositório Git pessoal** | Crítico | Endpoint de escrita só dispara mediante ação explícita de confirmação do "rascunho a lápis"; nunca auto-salvar rascunhos da IA no disco. |
| **Path traversal / escrita fora de `JOURNAL_REPO_PATH`** | Alto | Validar todos os caminhos no backend com `path.resolve` + `realpathSync`, permitindo escrita apenas dentro das 5 pastas autorizadas (`studies/`, `experiments/`, `articles/`, `videos/`, `reviews/`). |
| **Exposição de API key do LLM no frontend** | Alto | Chave fica apenas no `.env` local (gitignored) lido pelo backend Node; nunca em `VITE_*` ou bundle client-side. |
| **Scroll interno quebrando a ilusão de caderno físico** | Médio | Testar paginação com documentos reais longos (títulos, listas, blocos de código) garantindo overflow zero dentro da folha. |
| **Review semanal genérico / enciclopédico** | Médio | Prompt do agente ancorado nos arquivos reais da semana com instrução explícita: focar em *decisões, trade-offs, hipóteses e lacunas*, proibindo definições genéricas de conceitos. |

---

## 6. Itens Explicitamente Fora da V1 (Anti-Scope Creep)

Conforme `mvp1-brainstorm.md` §4, **NÃO implementar na V1**:
- Dashboards tecnológicos, KPIs numéricos, Knowledge Graph interativo, timeline de logs ou sidebar administrativa.
- Scroll interno dentro das folhas do caderno.
- Gravação silenciosa/automática sem aprovação do estado "rascunho a lápis".
- Entrada por voz/microfone, ingestão de vídeos gravados ou OCR/upload de fotos de caderno físico.
- Banco de dados externo (PostgreSQL/SQLite) ou cloud hosting.
- Novas categorias/pastas além de `studies/`, `experiments/`, `articles/`, `videos/` e `reviews/`.

---

## 7. Prompt de Kickoff para o Agentic Lab (`thzlab`)

Ao abrir `C:\thz-lab-projects\brainstorm-gba` no Antigravity com o `thzlab`, cole este prompt para iniciar a **Fase 0**:

```text
Workspace ativo: C:\thz-lab-projects\brainstorm-gba
Leia os documentos em C:\thz-lab-projects\brainstorm-gba\docs (mvp1-brainstorm.md e 02_Brainstorm_GBA_V1_Execution_Plan_and_Agentic_Lab_Handoff.md) como fonte de verdade da V1 (não modifique mvp1-brainstorm.md).
Se houver imagem válida em docs/images/, trate-a apenas como referência/inspiração estética — nunca como layout final congelado.

Regra inviolável: você pode propor soluções técnicas melhores (stack, lib de page-flip, paginação, integração LLM), mas NÃO deve ampliar o produto além da V1 (zero dashboards SaaS, zero scroll interno, zero gravação sem confirmação "rascunho a lápis", zero banco externo, zero novas pastas) sem justificar explicitamente a necessidade em relação a esses documentos e pedir minha aprovação.

Execute agora a Fase 0 (T0.1–T0.2):
1. Pergunte apenas os 2–3 dados práticos que faltam (caminho local do repo brainstorm-engineer-journal, provedor de LLM preferido e se há nova imagem em docs/images/).
2. Inspecione em modo read-only os templates em ./templates/ do repositório brainstorm-engineer-journal.
3. Proponha a stack local, a estratégia de page-flip + paginação sem scroll e o desenho do agente "rascunho a lápis" em um ADR curto para minha aprovação no Gate #1.
```
