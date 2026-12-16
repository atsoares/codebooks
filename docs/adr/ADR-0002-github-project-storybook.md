# ADR-0002: GitHub Project Storybook — Hybrid Live GitHub Pipeline, Multilingual Model & Four Core Experiences

- **Status:** `PROPOSED` *(Aguardando confirmação final do Fundador para iniciar implementação)*
- **Data:** 2026-12-16
- **Branch / Fork:** `brainstorm-gba-fork-20261216-2159-aa4e1398`
- **Escopo:** Evolução do Flipbook existente em uma **Developer Library & GitHub Project Storybook** focada exclusivamente em repositórios GitHub, preservando a engine de Flipbook/3D existente para compatibilidade com futuros merges da outra branch.

---

## 1. Decisões Arquiteturais Confirmadas

### 1.1 Foco Exclusivo & Preservação da Engine Flipbook/3D
- Este fork foca **exclusivamente** na experiência **GitHub Project Storybook** (sem expor o modo anterior `C:\engineering-journal`).
- Os componentes da engine de virada e 3D (`FlipBookStage.tsx`, `flipQueue.ts`, `ThreeCoverStage.tsx`, `threePageTexture.ts`) são **preservados e reutilizados** com alterações mínimas/aditivas para facilitar o merge futuro dos ajustes de animação 3D vindos da outra branch.
- **Project Book Covers** seguem estética editorial *coffee-table book* **sem elástico Moleskine**.

### 1.2 Pipeline Dinâmico Híbrido (GitHub REST API Real como Fonte Primária)
Separação estrita em camadas independentes no backend local Node/Hono (`127.0.0.1:3001`):
1. **URL Validator & Parser (`server/github/urlParser.ts`):** valida URLs públicas do GitHub (`https://github.com/<owner>/<repo>`).
2. **GitHub Data Collector (`server/github/githubClient.ts`):** consulta a **GitHub REST API pública** sem exigir login (pronto para `GITHUB_TOKEN` opcional / OAuth futuro). Coleta inicial: metadata, linguagens, tópicos, releases, commits, pull requests, issues e contribuidores (extensível para Discussions).
3. **Cache Local (`server/github/cacheStore.ts`):** persiste análises em `.cache/github-books/` *(gitignored)* para evitar re-fetch repetido, com opção de reanalisar.
4. **Normalization & Historical Analysis (`server/github/analyzer.ts`):** normaliza dados reais e executa **Story Discovery** — descobre capítulos organicamente a partir das evidências disponíveis. Repositórios pequenos geram livros menores e honestos (zero fabricação).
5. **Editorial Book Generator (`server/github/bookGenerator.ts`):** produz o modelo padronizado `StoryBook` reutilizando a mesma análise para múltiplas perspectivas (**Developer** e **Product / Business**), classificando explicitamente `verified_fact`, `evidence_interpretation`, `editorial_summary` e `illustrative_demo`, com links diretos às evidências no GitHub.
6. **Fallback Ilustrativo Explícito (`server/github/curatedFallbacks.ts`):** datasets ilustrativos para `reactjs/rfcs`, `microsoft/vscode` e `audacity/audacity` oferecidos **apenas como opção explícita** quando a API do GitHub estiver indisponível ou com rate-limit — nunca substituindo dados reais silenciosamente.

### 1.3 Arquitetura Multilíngue (Future-Ready — Um Livro, Múltiplos Idiomas de Leitura)
- **Princípio:** *One project, one book, multiple possible reading languages.*
- Separação explícita no modelo de dados:
  - `sourceLanguage`: idioma predominante do repositório original.
  - `bookLanguage`: idioma usado na geração editorial inicial (Inglês neste MVP).
  - `readingLanguage`: idioma de leitura selecionado pelo leitor.
- IDs estáveis e independentes de idioma (`bookId`, `chapterId`, `pageId`, `evidenceId`) e URL compartilhável única.
- Textos editoriais estruturados com `LocalizedText` (`{ default: string; translations?: Record<string, string> }`), preservando código, identificadores, nomes, links GitHub e citações originais intactos (sem implementar motor de tradução automática agora).

### 1.4 Developer Library — Sistema de Temas Customizáveis
- Arquitetura de tema desacoplada (`[data-library-theme]`, persistida em `localStorage`) que altera **apenas** a apresentação da estante, preservando intactas as capas, conteúdo e metadados dos livros.
- **Tema padrão implementado agora:** `dark-gallery` (*Dark Gallery* — atmosfera escura de galeria com lombadas físicas e iluminação quente, inspirada na referência *Yaren's Bookshelf*).
- **Fundação pronta na UI de configurações da Library** para temas futuros (`editorial-light`, `creative-studio`).

---

## 2. As 4 Experiências & Ordem de Implementação
1. **Camada de Dados & API Real GitHub:** `urlParser` + `githubClient` + `cacheStore` + `analyzer` + `bookGenerator` + `curatedFallbacks` + endpoints Hono (`/api/books`, `/api/books/analyze`, `/api/books/:owner/:repo`) testados em `reactjs/rfcs`, `microsoft/vscode` e `audacity/audacity`.
2. **Screen 01 — Developer Library:** header editorial, estante física *Dark Gallery* (lombadas distintas + revelação de capa/metadados no hover/seleção), entrada dinâmica de URL GitHub, filtros/ordenação, configurações de tema e Share Library.
3. **Screen 02 — Project Book Cover:** apresentação editorial *coffee-table* sem elástico, identidade visual única por projeto, resumo de evidências/contribuidores, Open Book (com transição 3D), Share Book e Back to Library.
4. **Screen 03 — Flipbook Reading Experience:** layouts editoriais variados (Opening, TOC, Chapter Opening, Narrative, Timeline, Decision, Discussion, Evolution, People, Technical, Closing), seletor de perspectiva **Developer** / **Product & Business**, rastreabilidade de evidências e badge de procedência (Real GitHub vs. Illustrative Demo).
5. **Screen 04 — My Footprint + Responsividade:** seção dedicada dentro do livro com linha do tempo de contribuições, marcos com evidência, contexto colaborativo, Share e adaptação desktop/tablet/mobile.
