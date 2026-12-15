\# Plano V1 (MVP) — Brainstorm Engineer Journal (Tactile Notebook UI)



\## 1. Identidade \& Enquadramento

\- \*\*Nome do Projeto:\*\* Brainstorm Engineer Journal

\- \*\*Slug sugerido (kebab-case):\*\* `brainstorm-engineer-journal`

\- \*\*Tipo:\*\* `web-app` / `ai-product` / `internal-tool`

\- \*\*Perfil sugerido:\*\* `express`

\- \*\*Promessa central (1 frase):\*\* Transformar o repositório local `brainstorm-engineer-journal` (\*"my brainstorm god brain activation mode, the place where I spend my time learning how to learn"\*) em um caderno físico pequeno e quadriculado com animação real de folhear páginas, onde o usuário escreve livremente e aprova sínteses "a lápis" de um agente sobre suas tomadas de decisão semanais antes de gravar no disco.



\## 2. Problema, Público \& Critérios de Sucesso

\- \*\*Dor concreta que resolve:\*\* Interfaces de engenharia tradicionais parecem dashboards tecnológicos frios e focam em memorizar termos técnicos, em vez de oferecer um objeto visual íntimo e tátil para revisar conexões entre estudos, experimentos e decisões tomadas ao longo da semana.

\- \*\*Como o usuário resolve isso hoje (status quo):\*\* Mantém um repositório local (`brainstorm-engineer-journal`) respaldado no GitHub via `git push` manual sempre que gera novos documentos nas pastas `studies/`, `experiments/`, `articles/`, `videos/` e `reviews/` usando templates Markdown em `./templates/`.

\- \*\*Usuário inicial (e público futuro, se houver):\*\*

&#x20; - \*\*Inicial:\*\* O próprio fundador (uso pessoal diário/semanal para aprendizado e revisão de decisões de engenharia).

&#x20; - \*\*Público futuro:\*\* \[EM ABERTO]

\- \*\*3 a 5 critérios mensuráveis de sucesso da V1:\*\*

&#x20; 1. O usuário abre a aplicação local, escolhe a cor da capa do caderno e folheia páginas quadriculadas pequenas com animação física realista (inspirada em cadernos Moleskine/Leuchtturm1917, \*Paper by WeTransfer\*, \*Bamboo Paper\* e nas referências manuscritas enviadas).

&#x20; 2. Documentos longos são quebrados automaticamente em múltiplas páginas folheáveis, sem barras de rolagem internas que quebrem a ilusão do papel físico.

&#x20; 3. O sistema lê e mapeia fielmente os arquivos `.md` do repositório `brainstorm-engineer-journal` para as 5 abas/marcadores (`studies/`, `experiments/`, `articles/`, `videos/`, `reviews/`).

&#x20; 4. Ao escrever ou colar texto livre na folha, o agente processa o conteúdo e exibe a proposta como um \*\*estado visual de "rascunho a lápis"\*\* na página; somente após a confirmação do usuário o sistema fixa o texto ("a tinta") e cria/edita o arquivo `.md` no disco.

&#x20; 5. O review semanal (`reviews/YYYY-Www.md`) gerado pelo agente explica o raciocínio das tomadas de decisão da semana e lacunas de estudo, sem despejar definições enciclopédicas de termos técnicos.



\## 3. Escopo Obrigatório da V1 (Menor Vertical Slice)

\- \*\*Requisitos obrigatórios (`MVP-01` a `MVP-N`):\*\*

&#x20; - `MVP-01`: \*\*Seletor de Capa do Caderno Fechado:\*\* Tela inicial apresentando o caderno físico fechado com opção de escolher a cor da capa e identificador do repositório (\*Brainstorm Engineer Journal\*).

&#x20; - `MVP-02`: \*\*Interior de Caderno Quadriculado Pequeno:\*\* Renderização de folhas em tom papel natural com grade quadriculada fina e estética manuscrita/editorial (inspirada nas referências visuais enviadas).

&#x20; - `MVP-03`: \*\*Animação Realista de Folhear Páginas + Paginação Automática:\*\* Interação fluida de virar folhas (arrastar/clicar) com sombra na lombada, quebrando automaticamente qualquer arquivo `.md` extenso em múltiplas páginas folheáveis (zero scroll interno).

&#x20; - `MVP-04`: \*\*Integração Direta com o Repositório Local:\*\* Consumir inicialmente apenas o repositório local `brainstorm-engineer-journal`, lendo os templates em `./templates/` e os arquivos nos 5 diretórios existentes:

&#x20;   - `studies/` (`YYYY-MM-DD-<slug>.md`)

&#x20;   - `experiments/` (`YYYY-MM-DD-<slug>.md`)

&#x20;   - `articles/` (`YYYY-MM-DD-<slug>.md`)

&#x20;   - `videos/` (`YYYY-MM-DD-<slug>.md`)

&#x20;   - `reviews/` (`YYYY-Www.md`)

&#x20; - `MVP-05`: \*\*Abas / Marcadores de Seção:\*\* Mapear os 5 diretórios existentes para abas visuais no caderno para navegação rápida entre seções.

&#x20; - `MVP-06`: \*\*Entrada Livre + Estado "Rascunho a Lápis" com Aprovação:\*\* Permitir digitar ou colar texto livre diretamente na folha; o agente estrutura o conteúdo conforme os templates do repositório e exibe o resultado visualmente como \*\*rascunho a lápis\*\* na página até o usuário confirmar para persistir ("a tinta") no disco.

&#x20; - `MVP-07`: \*\*Agente de Síntese de Tomada de Decisão (Review Semanal):\*\* Cruzar as entradas e arquivos do repositório para propor atualizações em `reviews/YYYY-Www.md` (também passando pelo estado de rascunho a lápis antes de salvar) focadas em explicar decisões tomadas na semana e lacunas de estudo.



\- \*\*Fluxo principal ponta a ponta:\*\*

&#x20; 1. Usuário inicia a aplicação localmente (`localhost`), já apontada para o repositório `brainstorm-engineer-journal`.

&#x20; 2. Na tela inicial, escolhe a cor da capa do caderno e o abre.

&#x20; 3. Folheia as páginas quadriculadas (com quebra automática de páginas para textos longos) ou salta pelas 5 abas (`studies`, `experiments`, `articles`, `videos`, `reviews`).

&#x20; 4. Em uma folha, digita ou cola texto livre sobre o que está fazendo, estudando ou pensando.

&#x20; 5. O agente processa a entrada, aplica o template correspondente e renderiza a saída na folha como \*\*rascunho a lápis\*\* (visualmente distinto do conteúdo já salvo).

&#x20; 6. Usuário revisa e confirma o rascunho na folha; o sistema converte o visual para definitivo ("a tinta") e cria/edita o arquivo `.md` diretamente no disco.

&#x20; 7. Usuário realiza `git push` no seu fluxo habitual para backup no GitHub.



\- \*\*Definição de Pronto da V1:\*\*

&#x20; - Caderno interativo rodando localmente com escolha de cor de capa, papel quadriculado, paginação automática multi-folha e animação de \*page flip\*.

&#x20; - Leitura dos templates em `./templates/\*.template.md` e escrita direta em disco nos 5 diretórios reais do `brainstorm-engineer-journal` funcionando apenas após aprovação explícita do estado "rascunho a lápis".

&#x20; - Review semanal gerado pelo agente validado pelo fundador quanto à clareza sobre tomada de decisão e qualidade estética do caderno.



\## 4. Explicitamente Fora da V1 (Anti-Scope Creep)

\- \*\*Dashboards tecnológicos e telas de SaaS:\*\* Estão \*\*descartados\*\* layouts de \*Dashboard com KPIs numéricos\*, \*Knowledge Graph interativo\*, \*Timeline estilo feed de logs\* e \*Sidebar de administração\*. Toda a experiência acontece dentro do caderno.

\- \*\*Scroll interno dentro das folhas do caderno:\*\* Descartado; textos longos devem obrigatoriamente quebrar em novas páginas folheáveis.

\- \*\*Gravação silenciosa/automática sem confirmação:\*\* O agente nunca grava no disco sem passar pela confirmação visual do "rascunho a lápis".

\- \*\*Entrada por voz / microfone e ingestão de vídeos gravados:\*\* Descartados da V1; a entrada inicial será exclusivamente texto livre colado ou digitado na folha.

\- \*\*OCR / upload de fotos de caderno físico na V1:\*\* Fica para fases futuras.

\- \*\*Banco de dados externo (PostgreSQL / SQLite) ou Cloud Hosting:\*\* Filesystem local (Markdown + Git) é a única fonte da verdade na V1.

\- \*\*Novas categorias de tags/pastas além das 5 existentes:\*\* Manter estritamente `studies`, `experiments`, `articles`, `videos` e `reviews`.



\## 5. UX, Interface \& Princípios de Experiência

\- \*\*Modalidade / Plataforma:\*\* Aplicação Web local-first (`localhost`), otimizada para visualização em desktop (página dupla aberta, como nas referências visuais) com suporte responsivo.

\- \*\*Idioma inicial da interface:\*\* Português (suportando conteúdo técnico bilíngue Português/Inglês nos arquivos Markdown).

\- \*\*Telas, fluxos ou comandos essenciais:\*\*

&#x20; - \*\*Estado 1 — Capa Fechada:\*\* Objeto caderno tátil com seletor de cor da capa e título/conceito do repositório.

&#x20; - \*\*Estado 2 — Caderno Aberto (Spread):\*\* Duas páginas quadriculadas lado a lado com sombra na lombada central, abas de seção nas bordas, paginação automática sem scroll e área de escrita livre integrada às linhas do papel.

&#x20; - \*\*Estado 3 — Rascunho a Lápis vs. Tinta Definitiva:\*\* Diferenciação visual clara na folha entre conteúdo proposto pelo agente (traço/grafite suave + ação discreta de confirmar/descartar na própria folha) e conteúdo já persistido no `.md` (tinta nítida).

\- \*\*Regras de UX / transparência:\*\*

&#x20; - \*\*Estética "Orgulho de Usar" (Anti-SaaS):\*\* Visual inspirado em \*Paper by WeTransfer\*, \*Bamboo Paper\* e nas fotos de referência enviadas (papel creme/amarelado leve, grade quadriculada sutil, esboços geométricos, tipografia que remete a escrita humana limpa).

&#x20; - \*\*Foco Cognitivo:\*\* O texto gerado pelo agente deve responder \*"por que tomei essa decisão e o que falta conectar?"\*, nunca \*"o que significa este termo técnico?"\*.



\## 6. Segurança, Privacidade \& Restrições Reais

\- \*\*Dados sensíveis / privacidade:\*\* Todo o conteúdo permanece local no disco do usuário e no seu repositório GitHub pessoal.

\- \*\*Permissões, autenticação/autorização ou limites de segurança obrigatórios:\*\*

&#x20; - Operação restrita exclusivamente ao diretório local do repositório `brainstorm-engineer-journal` (o caminho já é conhecido/acessível no ambiente local do usuário).

&#x20; - Nenhuma escrita no disco ocorre antes da confirmação do usuário no estado de rascunho a lápis.

\- \*\*Restrições reais:\*\*

&#x20; - Execução inicial 100% local (`localhost`).

&#x20; - Compatibilidade total com o repositório Git existente (não gerar arquivos temporários sujos dentro das pastas de conteúdo que poluam o `git status`).



\## 7. Decisões Já Fechadas vs. Decisões Abertas para o Agentic Lab (`thzlab`)

\- \*\*Decisões já fechadas pelo fundador:\*\*

&#x20; - \*\*Direção Visual:\*\* Caderno físico pequeno e quadriculado com escolha de cor de capa e animação realista de folhear páginas.

&#x20; - \*\*Paginação:\*\* Quebra automática em múltiplas páginas folheáveis para documentos extensos (sem scroll interno).



