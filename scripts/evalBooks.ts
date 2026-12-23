import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StoryBook } from '../src/types/storybook';
import { evaluateBookCohort } from '../server/editorial/editorialEval';

const CACHE_DIR = join(process.cwd(), '.cache', 'github-books');
const REPORT_MD_PATH = join(process.cwd(), 'evals', 'latest-eval-report.md');
const REPORT_JSON_PATH = join(process.cwd(), 'evals', 'latest-eval-report.json');

function loadCachedBooks(): StoryBook[] {
  const files = readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json'));
  const books: StoryBook[] = [];
  for (const file of files) {
    try {
      const raw = JSON.parse(readFileSync(join(CACHE_DIR, file), 'utf8')) as
        | StoryBook
        | { book?: StoryBook };
      const parsed = 'book' in raw && raw.book ? raw.book : (raw as StoryBook);
      if (parsed?.owner && parsed?.repo && parsed?.editions?.developer) {
        books.push(parsed);
      }
    } catch {
      // Skip malformed cache entries
    }
  }
  return books;
}

const books = loadCachedBooks();
if (books.length === 0) {
  console.log('No cached books found in .cache/github-books/.');
  process.exit(0);
}

const cohort = evaluateBookCohort(books, 'pt-BR');

console.log(`\n=== Codebooks Editorial Didactic Eval (${cohort.language}) ===`);
console.log(
  `Books: ${cohort.bookCount} | Average Score: ${cohort.averageScore}/100 | Cross-Book Title Overlap: ${Math.round(cohort.crossBookTitleSimilarity * 100)}% (Diversity: ${cohort.crossBookDiversityScore}/10)\n`
);

const lines: string[] = [
  `# Editorial Didactic Eval Report (${cohort.language})`,
  '',
  `- **Evaluated At:** ${cohort.evaluatedAt}`,
  `- **Books Evaluated:** ${cohort.bookCount}`,
  `- **Cohort Average Score:** **${cohort.averageScore}/100**`,
  `- **Cross-Book Title Overlap:** ${Math.round(cohort.crossBookTitleSimilarity * 100)}% (Diversity Score: ${cohort.crossBookDiversityScore}/10)`,
  '',
  '| Repository | Mode | Total | Grade | Titles (/20) | Synthesis (/20) | No-Noise (/20) | Concrete (/15) | Purity (/15) | Diversity (/10) |',
  '|---|---|---:|:---:|---:|---:|---:|---:|---:|---:|',
];

for (const b of cohort.books) {
  const dim = (id: string) => b.dimensions.find((d) => d.id === id)?.score ?? 0;
  console.log(
    `${b.repoFullName.padEnd(32)} [${b.engineMode.padEnd(13)}] ${String(b.totalScore).padStart(3)}/100 (${b.grade}) | Titles:${dim('title_specificity')}/20 Synth:${dim('didactic_synthesis')}/20 Noise:${dim('zero_bureaucratic_noise')}/20 Concrete:${dim('architectural_concreteness')}/15 Purity:${dim('language_purity')}/15 Div:${dim('cross_book_diversity')}/10`
  );
  if (b.antiPatternsTriggered.length > 0) {
    for (const ap of b.antiPatternsTriggered) {
      console.log(`   ! ${ap}`);
    }
  }
  lines.push(
    `| \`${b.repoFullName}\` | ${b.engineMode} | **${b.totalScore}/100** | **${b.grade}** | ${dim('title_specificity')} | ${dim('didactic_synthesis')} | ${dim('zero_bureaucratic_noise')} | ${dim('architectural_concreteness')} | ${dim('language_purity')} | ${dim('cross_book_diversity')} |`
  );
}

lines.push('', '## Detailed Diagnostics & Anti-Patterns', '');
for (const b of cohort.books) {
  lines.push(`### ${b.repoFullName} — ${b.totalScore}/100 (Grade ${b.grade})`);
  if (b.goodPatternsObserved.length > 0) {
    lines.push('- **Good Patterns:** ' + b.goodPatternsObserved.join('; '));
  }
  if (b.antiPatternsTriggered.length > 0) {
    lines.push('- **Anti-Patterns:** ' + b.antiPatternsTriggered.join('; '));
  }
  for (const d of b.dimensions) {
    if (d.findings.length > 0) {
      lines.push(`- **${d.name} (${d.score}/${d.maxScore}):**`);
      for (const f of d.findings.slice(0, 5)) {
        lines.push(`  - ${f}`);
      }
    }
  }
  lines.push('');
}

writeFileSync(REPORT_MD_PATH, lines.join('\n'), 'utf8');
writeFileSync(REPORT_JSON_PATH, JSON.stringify(cohort, null, 2), 'utf8');
console.log(`\nSaved detailed report to evals/latest-eval-report.md`);
