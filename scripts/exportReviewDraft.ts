/**
 * Export an Obsidian-ready Book Review Draft for Human-in-the-Loop ("Edit-to-Principle") Evals.
 *
 * Usage:
 *   npm run eval:draft -- atsoares/codebooks --lang pt-BR --version v1
 *   npm run eval:draft -- anthropics/claude-code --lang en --version v1 --perspective developer
 *
 * Creates two files under `evals/reviews/<owner>-<repo>/`:
 *   - `<version>-baseline.md`  (untouched reference copy for semantic diffing)
 *   - `<version>-review.md`    (Obsidian-friendly working copy for human edits & tags)
 *
 * Privacy Invariant:
 * - Refuses to write private repositories to disk.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchLiveGitHubDataset } from '../server/github/githubClient';
import { classifyRepositoryArchetype } from '../server/editorial/repositoryArchetype';
import { generateStoryBookFromLiveGitHub } from '../server/github/bookGenerator';
import { evaluateBookCohort } from '../server/editorial/editorialEval';
import { exportStoryBookToMarkdown } from '../src/lib/exportBookMarkdown';
import type { ReadingPerspective } from '../src/types/storybook';

const VALID_REPO_SLUG = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function parseArgs(argv: string[]) {
  let repoSlug = '';
  let lang: 'pt-BR' | 'en' = 'pt-BR';
  let version = 'v1';
  let perspective: ReadingPerspective = 'developer';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--') && !repoSlug && VALID_REPO_SLUG.test(arg)) {
      repoSlug = arg;
    } else if (arg === '--lang') {
      const val = argv[++i];
      if (val === 'en' || val === 'pt-BR') lang = val;
    } else if (arg === '--version') {
      const val = argv[++i];
      if (val && /^[A-Za-z0-9._-]+$/.test(val)) version = val;
    } else if (arg === '--perspective') {
      const val = argv[++i];
      if (val === 'developer' || val === 'business') perspective = val;
    }
  }

  return { repoSlug, lang, version, perspective };
}

async function main() {
  const { repoSlug, lang, version, perspective } = parseArgs(process.argv.slice(2));
  if (!repoSlug) {
    console.error('Usage: npm run eval:draft -- <owner/repo> [--lang pt-BR|en] [--version v1] [--perspective developer|business]');
    process.exit(1);
  }

  const [owner, repo] = repoSlug.split('/');
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;

  console.log(`\nFetching ${repoSlug} and generating ${version} review draft (${lang} · ${perspective})...`);
  const dataset = await fetchLiveGitHubDataset(owner, repo, { authToken: token });

  if (dataset.repo.private) {
    console.error('ABORTED: Refusing to export private repository to disk (zero-disk privacy invariant).');
    process.exit(1);
  }

  const archetype = classifyRepositoryArchetype(dataset);
  const book = generateStoryBookFromLiveGitHub(dataset);
  const cohort = evaluateBookCohort([book], lang);
  const evalReport = cohort.books[0];
  const bodyMarkdown = exportStoryBookToMarkdown(book, perspective, lang);

  const safeDir = `${book.owner}-${book.repo}`.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  const outDir = join(process.cwd(), 'evals', 'reviews', safeDir);
  mkdirSync(outDir, { recursive: true });

  const dimSummary = (evalReport?.dimensions ?? [])
    .map((d) => `${d.id}: ${d.score}/${d.maxScore}`)
    .join(' | ');

  const frontmatter = [
    '---',
    `repo: "${book.owner}/${book.repo}"`,
    `version: "${version}"`,
    `language: "${lang}"`,
    `perspective: "${perspective}"`,
    `archetype: "${archetype.id}"`,
    `secondary_lens: "${archetype.secondaryLens?.id ?? 'none'}"`,
    `quality_gate: ${book.qualityReport?.score ?? 0}`,
    `didactic_score: ${evalReport?.totalScore ?? 0}`,
    `grade: "${evalReport?.grade ?? '-'}"`,
    `status: "awaiting-human-review"`,
    `generated_at: "${new Date().toISOString()}"`,
    'tags:',
    '  - codebooks-eval',
    '  - human-review',
    `  - archetype/${archetype.id}`,
    '---',
    '',
  ].join('\n');

  const reviewGuide =
    lang === 'pt-BR'
      ? [
          '> [!tip] Guia de Revisão Assistida (Edit-to-Principle)',
          '> **Como revisar este livro (no Obsidian ou no seu editor):**',
          '> 1. **Edite livremente** qualquer parágrafo, título ou explicação que você escreveria melhor (não precisa preservar o original — já salvamos uma cópia limpa em `' + `${version}-baseline.md` + '` para comparação).',
          '> 2. **Marque trechos** com tags curtas se preferir só comentar sem reescrever:',
          '>    - `[BOM]` — trecho claro, fluido, bom equilíbrio didático',
          '>    - `[DENSO]` — carga cognitiva alta, jargão sem âncora mental',
          '>    - `[RASO]` — óbvio demais, faltou profundidade O\'Reilly / trade-off real',
          '>    - `[LINEAR]` — depende demais de capítulos anteriores (quebra leitura não-linear)',
          '>    - `[TEMPLATE]` — soou mecânico ou repetitivo',
          '> 3. Quando terminar, salve este arquivo e me peça: **"analisa minha revisão do ' + `${book.repo}` + '"**. Eu vou extrair os **princípios editoriais** por trás das suas mudanças (e confirmar com você antes de atualizar o motor).',
          '',
          `> [!info] Diagnóstico Automático (${version})`,
          `> - **Arquétipo:** \`${archetype.id}\`${archetype.secondaryLens ? ` + Lente Secundária \`${archetype.secondaryLens.id}\`` : ''}`,
          `> - **Quality Gate:** ${book.qualityReport?.score ?? 0}/100 · **Didactic Eval:** **${evalReport?.totalScore ?? 0}/100 (${evalReport?.grade ?? '-'})**`,
          `> - **Dimensões:** ${dimSummary}`,
          '',
          '---',
          '',
        ].join('\n')
      : [
          '> [!tip] Assisted Review Guide (Edit-to-Principle)',
          '> 1. **Edit any passage directly** — a clean baseline copy is already saved at `' + `${version}-baseline.md` + '`.',
          '> 2. Or leave inline tags: `[GOOD]`, `[DENSE]`, `[SHALLOW]`, `[LINEAR]`, `[TEMPLATE]`.',
          '> 3. When done, ask me to analyze your review so we extract general editorial principles rather than literal phrasing.',
          '',
          `> [!info] Automated Diagnostics (${version})`,
          `> - **Archetype:** \`${archetype.id}\`${archetype.secondaryLens ? ` + Secondary Lens \`${archetype.secondaryLens.id}\`` : ''}`,
          `> - **Quality Gate:** ${book.qualityReport?.score ?? 0}/100 · **Didactic Eval:** **${evalReport?.totalScore ?? 0}/100 (${evalReport?.grade ?? '-'})**`,
          `> - **Dimensions:** ${dimSummary}`,
          '',
          '---',
          '',
        ].join('\n');

  const baselinePath = join(outDir, `${version}-baseline.md`);
  const reviewPath = join(outDir, `${version}-review.md`);

  writeFileSync(baselinePath, frontmatter + bodyMarkdown, 'utf8');
  writeFileSync(reviewPath, frontmatter + reviewGuide + bodyMarkdown, 'utf8');

  console.log(`\nExported review draft for ${book.owner}/${book.repo}:`);
  console.log(`  - Baseline (untouched): evals/reviews/${safeDir}/${version}-baseline.md`);
  console.log(`  - Review (edit here):   evals/reviews/${safeDir}/${version}-review.md`);
  console.log(`  - Archetype: ${archetype.id}${archetype.secondaryLens ? ` + ${archetype.secondaryLens.id}` : ''} | QG ${book.qualityReport?.score ?? 0}/100 | Didactic ${evalReport?.totalScore ?? 0}/100 (${evalReport?.grade ?? '-'})\n`);
}

void main();
