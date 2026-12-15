import type { JournalSection } from '../types/notebook';

export interface SampleDoc {
  section: JournalSection;
  filename: string;
  title: string;
  markdown: string;
}

/**
 * Sample long Markdown content used in Phase 1 (before Phase 2 connects C:\engineering-journal)
 * to verify realistic multi-sheet pagination with zero internal scroll.
 */
export const PHASE1_SAMPLE_DOCS: SampleDoc[] = [
  {
    section: 'studies',
    filename: '2026-12-15-learning-how-to-learn-tactile.md',
    title: 'Learning How to Learn — Caderno Tátil',
    markdown: `# Study Note — Learning How to Learn em Engenharia

- **Date:** \`2026-12-15\`
- **Status:** \`Annotated\`
- **Cycle Stage:** \`READ\` → \`WRITE\` → \`BUILD\` → \`EXPLAIN\`

## Topic

Por que revisar conexões de tomada de decisão funciona melhor em um caderno tátil do que em dashboards frios.

## Main Concepts

- Interfaces de engenharia tradicionais tratam aprendizado como um banco de métricas ou um feed infinito de logs, incentivando memorização passiva de jargões técnicos.
- Um caderno físico pequeno força síntese: cada folha tem espaço finito, obrigando o pensamento a se organizar em blocos claros e folheáveis sem barras de rolagem.
- A separação visual entre **rascunho a lápis** (hipótese proposta pelo agente) e **tinta definitiva** (decisão confirmada e gravada no disco) cria fricção saudável contra automação silenciosa.

## Handwritten Annotations & Reading Highlights

- \`[Pág. 14]\`: "O papel não rola; ele vira. Quando uma ideia não cabe na folha, virar a página cria uma pausa cognitiva natural."
- \`[Pág. 27]\`: O contraste entre grafite suave e tinta escura ajuda o olho a distinguir instantaneamente o que ainda está aberto para revisão do que já virou compromisso registrado.
- \`[Pág. 41]\`: Revisões semanais úteis não explicam *o que é* um padrão; elas explicam *por que escolhemos* este trade-off nesta semana e o que ainda não fechou na nossa cabeça.

## Questions

- Qual é a densidade tipográfica ideal para um caderno quadriculado pequeno em tela desktop, mantendo conforto visual e sensação de objeto físico?
- Como quebrar automaticamente blocos de código e listas extensas entre folhas consecutivas sem deixar títulos órfãos no rodapé da página?
- Quanto tempo leva para o ciclo \`READ → WRITE → BUILD → EXPLAIN\` virar hábito diário quando a captura começa por texto livre na folha?

## Personal Interpretation

- O que ressoa com meu modelo mental atual: manter o repositório local Markdown + Git como fonte única da verdade evita lock-in, preserva histórico limpo e mantém o controle total na minha máquina.
- O que quero testar na prática: validar se a engine própria de *page-flip* em CSS 3D mantém o miolo da folha 100% fluido para digitação e seleção de texto, sem perder a sensação física de virar a página com sombra na lombada.

## Practical Implications

- Toda entrada escrita na folha deve primeiro virar proposta a lápis estruturada nos templates reais do repositório.
- O paginador precisa medir a altura real dos blocos renderizados no espelho offscreen e dividir blocos maiores que uma página, garantindo \`overflow: hidden\` sem cortar uma única palavra.

\`\`\`ts
// Exemplo de verificação de invariante: zero overflow interno
const fitsOnSheet = measuredHeight <= usableSheetHeight;
if (!fitsOnSheet) {
  splitAcrossConsecutiveSheets(block);
}
\`\`\`

## Related Experiments

- \`../experiments/2026-12-15-css-3d-page-flip.md\` — validação da curva de virada de folha e sombra central na lombada.
`,
  },
  {
    section: 'experiments',
    filename: '2026-12-15-css-3d-page-flip.md',
    title: 'CSS 3D Page-Flip vs. Edição Livre',
    markdown: `# Experiment — CSS 3D Page-Flip sem Sequestro de Ponteiro

- **Date:** \`2026-12-15\`
- **Status:** \`Running\`
- **Related Study:** \`../studies/2026-12-15-learning-how-to-learn-tactile.md\`

> **Boundary Note:** An experiment result is a learning observation, **not** an approved Architecture Decision Record.

## Hypothesis

Se acionarmos a virada de página apenas pelas bordas/cantos da folha, setas do teclado e abas laterais (usando CSS 3D \`rotateY\` + sombra dinâmica na lombada), então a digitação livre e a seleção de texto no miolo da folha permanecerão 100% naturais.

## Procedure

1. Renderizar spread duplo em papel creme quadriculado com lombada sombreada.
2. Medir blocos Markdown em container offscreen espelhado e distribuir em folhas fixas sem scroll.
3. Virar folhas por clique/arraste nos cantos externos e pelas setas \`←\` / \`→\`.

## Expected Result

- Animação suave de virada de folha com profundidade física.
- Zero scroll interno mesmo com documentos longos.
`,
  },
  {
    section: 'reviews',
    filename: '2026-W51.md',
    title: 'Weekly Review — 2026-W51',
    markdown: `# Weekly Review — 2026-W51

- **Week Range:** \`2026-12-14\` to \`2026-12-20\`
- **Focus Theme (Optional):** \`Tactile Notebook Foundation\`

## What I Understood

- Separar a proposta do agente (em memória, a lápis) da persistência em disco (a tinta, só após confirmação) elimina o medo de poluir o repositório Git pessoal.
- Paginação determinística por medição real de blocos evita heurísticas frágeis de contagem de caracteres.

## What Remains Unclear

- Como calibrar o prompt do review semanal para cruzar múltiplas notas da semana mantendo concisão de 2 a 4 folhas.

## What I Will Do Next

- **Next Reading:** Revisar notas existentes em \`C:\\engineering-journal\` na Fase 2.
- **Next Small Experiment:** Conectar o \`RepoAccessService\` read-only com testes de path confinement.
`,
  },
];
