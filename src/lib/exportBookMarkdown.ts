import {
  resolveLocalizedText,
  type ReadingPerspective,
  type StoryBook,
  type StoryChapter,
  type StoryPage,
} from '../types/storybook';

function renderPageMarkdown(
  page: StoryPage,
  lang?: string,
  chapterById?: Map<string, StoryChapter>
): string {
  const isPt = lang === 'pt-BR';
  const lines: string[] = [];
  const headline = resolveLocalizedText(page.headline, lang);
  const eyebrow = page.eyebrow ? resolveLocalizedText(page.eyebrow, lang) : '';
  const lead = page.lead ? resolveLocalizedText(page.lead, lang) : '';

  lines.push(`## ${isPt ? 'Página' : 'Page'} ${page.pageNumber} — ${headline}`);
  if (eyebrow) {
    lines.push(
      `*${eyebrow}* · ${isPt ? 'Classificação' : 'Classification'}: \`${page.classification}\` · Layout: \`${page.layout}\``
    );
  }
  lines.push('');

  if (lead) {
    lines.push(`> ${lead}`);
    lines.push('');
  }

  if (page.diagram) {
    lines.push(`### ${resolveLocalizedText(page.diagram.title, lang)}`);
    lines.push('');
    lines.push('```mermaid');
    lines.push(page.diagram.mermaidCode);
    lines.push('```');
    lines.push(`*${resolveLocalizedText(page.diagram.caption, lang)}*`);
    lines.push('');
  }

  if (page.architectureFlow && page.architectureFlow.length >= 2) {
    lines.push(`\`${page.architectureFlow.join(' → ')}\``);
    lines.push('');
  }

  if (page.editorialCallouts && page.editorialCallouts.length > 0) {
    for (const c of page.editorialCallouts) {
      const tag = c.kind === 'tip' ? 'TIP' : c.kind === 'warning' ? 'WARNING' : 'NOTE';
      lines.push(`> **[${tag}] ${resolveLocalizedText(c.title, lang)}:** ${resolveLocalizedText(c.body, lang)}`);
      lines.push('');
    }
  }

  if (page.tocEntries && page.tocEntries.length > 0) {
    for (const entry of page.tocEntries) {
      lines.push(
        `- **${entry.chapterNumber}. ${resolveLocalizedText(entry.title, lang)}** (${entry.period}) — p. ${entry.startPageNumber}`
      );
    }
    lines.push('');
  }

  if (page.orientation) {
    lines.push(
      `- **${isPt ? 'Público-Alvo' : 'Intended Audience'}:** ${resolveLocalizedText(page.orientation.audience, lang)}`
    );
    lines.push(
      `- **${isPt ? 'Pré-Requisitos' : 'Prerequisites'}:** ${resolveLocalizedText(page.orientation.prerequisites, lang)}`
    );
    lines.push(
      `- **${isPt ? 'Última Evidência Verificada' : 'Latest Verified Evidence'}:** ${page.orientation.latestEvidenceDate}`
    );
    if (page.orientation.learningOutcomes.length > 0) {
      lines.push(`- **${isPt ? 'O que você vai explorar' : 'What You Will Explore'}:**`);
      for (const item of page.orientation.learningOutcomes) {
        lines.push(`  - ${resolveLocalizedText(item, lang)}`);
      }
    }
    lines.push('');
  }

  if (page.body && page.body.length > 0) {
    for (const para of page.body) {
      lines.push(resolveLocalizedText(para, lang));
      lines.push('');
    }
  }

  if (page.timelineEvents && page.timelineEvents.length > 0) {
    for (const ev of page.timelineEvents) {
      lines.push(
        `- **${ev.date} — ${resolveLocalizedText(ev.title, lang)}:** ${resolveLocalizedText(ev.detail, lang)}`
      );
    }
    lines.push('');
  }

  if (page.decision) {
    lines.push(
      `**${isPt ? 'Questão / Proposta' : 'Question / Proposal'}:** ${resolveLocalizedText(page.decision.question, lang)}`
    );
    lines.push('');
    lines.push(
      `**${isPt ? 'Contexto' : 'Context'}:** ${resolveLocalizedText(page.decision.context, lang)}`
    );
    lines.push('');
    if (page.decision.alternatives.length > 0) {
      lines.push(`**${isPt ? 'Alternativas & Caminhos' : 'Alternatives & Paths'}:**`);
      for (const alt of page.decision.alternatives) {
        lines.push(`- ${resolveLocalizedText(alt, lang)}`);
      }
      lines.push('');
    }
    lines.push(
      `**${isPt ? 'Decisão Registrada' : 'Recorded Outcome'}:** ${resolveLocalizedText(page.decision.outcome, lang)}`
    );
    lines.push('');
  }

  if (page.discussions && page.discussions.length > 0) {
    for (const d of page.discussions) {
      lines.push(`> "${d.originalQuote}" — @${d.author} ([${d.evidenceLabel}](${d.evidenceUrl}))`);
      lines.push(`> ${isPt ? 'Contexto' : 'Context'}: ${resolveLocalizedText(d.context, lang)}`);
      lines.push('');
    }
  }

  if (page.evolution) {
    lines.push(
      `- **${resolveLocalizedText(page.evolution.beforeLabel, lang)}:** ${resolveLocalizedText(page.evolution.beforeText, lang)}`
    );
    lines.push(
      `- **${resolveLocalizedText(page.evolution.afterLabel, lang)}:** ${resolveLocalizedText(page.evolution.afterText, lang)}`
    );
    lines.push(
      `- **${isPt ? 'Nota' : 'Note'}:** ${resolveLocalizedText(page.evolution.whyItChanged, lang)}`
    );
    lines.push('');
  }

  if (page.contributors && page.contributors.length > 0) {
    lines.push(
      `**${isPt ? 'Contribuidores Observados & Foco por Subsistema' : 'Observed Contributors & Subsystem Focus'}:**`
    );
    for (const c of page.contributors) {
      const role = resolveLocalizedText(c.roleLabel, lang);
      lines.push(`- [@${c.login}](${c.profileUrl}) — ${role}`);
    }
    lines.push('');
  }

  if (page.codeSnippet) {
    lines.push(`**${resolveLocalizedText(page.codeSnippet.caption, lang)}:**`);
    lines.push('```' + (page.codeSnippet.language || 'text'));
    lines.push((lang ? page.codeSnippet.codeTranslations?.[lang] : undefined) ?? page.codeSnippet.code);
    lines.push('```');
    lines.push('');
  }

  if (page.referenceIndex && page.referenceIndex.length > 0) {
    for (let i = 0; i < page.referenceIndex.length; i++) {
      const ref = page.referenceIndex[i];
      lines.push(
        `${i + 1}. [${ref.label}](${ref.url}) (\`${ref.kind}\`${ref.date ? ` · ${ref.date}` : ''})`
      );
    }
    lines.push('');
  }

  if (page.layout === 'chapter-opening' && page.chapterId && chapterById) {
    const ch = chapterById.get(page.chapterId);
    if (ch?.quickTakeaway) {
      lines.push(
        `**${isPt ? 'Resumo Rápido (5 min)' : 'Quick Takeaway (5 min)'}:** ${resolveLocalizedText(ch.quickTakeaway, lang)}`
      );
      lines.push('');
    }
    if (ch?.explainer) {
      lines.push(
        `### ${isPt ? 'Explicar este capítulo (4 Lentes)' : 'Explain This Chapter (4 Lenses)'}`
      );
      lines.push('');
      lines.push(
        `- **${isPt ? 'Simples' : 'Simple'}:** ${resolveLocalizedText(ch.explainer.simple, lang)}`
      );
      lines.push(
        `- **${isPt ? 'Técnico' : 'Technical'}:** ${resolveLocalizedText(ch.explainer.technical, lang)}`
      );
      if (ch.explainer.codeEvidence.length > 0) {
        lines.push(`- **${isPt ? 'Evidências no Código' : 'Code Evidence'}:**`);
        for (const ev of ch.explainer.codeEvidence) {
          lines.push(
            `  - [${ev.label}](${ev.url}) — ${resolveLocalizedText(ev.proves, lang)}`
          );
        }
      }
      lines.push(
        `- **${isPt ? 'Exercício Prático' : 'Practical Exercise'}:** ${resolveLocalizedText(ch.explainer.practicalExercise.goal, lang)}`
      );
      ch.explainer.practicalExercise.steps.forEach((step, idx) => {
        lines.push(`  ${idx + 1}. ${resolveLocalizedText(step, lang)}`);
      });
      lines.push(
        `  - **${isPt ? 'Verificação' : 'Check'}:** ${resolveLocalizedText(ch.explainer.practicalExercise.checkQuestion, lang)}`
      );
      lines.push(
        `  - **${isPt ? 'Resposta verificada' : 'Verified answer'}:** ${resolveLocalizedText(ch.explainer.practicalExercise.answerHint, lang)}`
      );
      lines.push('');
    }
  }

  if (page.evidence.length > 0) {
    lines.push(
      `**${isPt ? 'Fontes' : 'Sources'}:** ${page.evidence.map((ev) => `[${ev.label}](${ev.url})`).join(' · ')}`
    );
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Experimental evaluation utility: exports the complete StoryBook text (including both
 * Developer and Product/Business perspective notes, evidence links, and Quality Gate metadata)
 * into a single portable Markdown document for benchmarking against repo-archaeology tools.
 */
export function exportStoryBookToMarkdown(
  book: StoryBook,
  perspective: ReadingPerspective = 'developer',
  readingLanguage?: string
): string {
  const edition = book.editions[perspective];
  const otherPerspective: ReadingPerspective =
    perspective === 'developer' ? 'product' : 'developer';
  const otherEdition = book.editions[otherPerspective];

  const isPt = readingLanguage === 'pt-BR';
  const lines: string[] = [];
  lines.push(`# ${resolveLocalizedText(book.title, readingLanguage)}`);
  lines.push(`> ${resolveLocalizedText(book.subtitle, readingLanguage)}`);
  lines.push('');
  lines.push(`- **${isPt ? 'Repositório' : 'Repository'}:** [${book.owner}/${book.repo}](${book.repoUrl})`);
  lines.push(`- **${isPt ? 'Perspectiva da Edição' : 'Edition Perspective'}:** \`${perspective}\``);
  lines.push(`- **${isPt ? 'Idioma de Leitura' : 'Reading Language'}:** \`${readingLanguage ?? 'en'}\``);
  lines.push(`- **${isPt ? 'Período Coberto' : 'Period Covered'}:** ${book.period}`);
  lines.push(`- **${isPt ? 'Proveniência' : 'Provenance'}:** \`${book.provenance}\` — ${resolveLocalizedText(book.provenanceNote, readingLanguage)}`);
  if (book.latestEvidenceDate) {
    lines.push(`- **${isPt ? 'Última Evidência Verificada' : 'Latest Verified Evidence'}:** ${book.latestEvidenceDate}`);
  }
  if (book.qualityReport) {
    lines.push(
      `- **${isPt ? 'Quality Gate Determinístico' : 'Deterministic Quality Gate'}:** ${book.qualityReport.passed ? (isPt ? 'APROVADO' : 'PASSED') : (isPt ? 'REVISAR' : 'NEEDS REVIEW')} (${book.qualityReport.score}/100)`
    );
  }
  lines.push(
    `- **${isPt ? 'Amostra de Evidências' : 'Evidence Sample'}:** ${book.evidenceSummary.pullRequestsAnalyzed} PRs · ${book.evidenceSummary.issuesAnalyzed} issues · ${book.evidenceSummary.commitsAnalyzed} commits · ${book.evidenceSummary.releasesAnalyzed} releases`
  );
  if (book.languages.length > 0) {
    lines.push(`- **${isPt ? 'Linguagens' : 'Languages'}:** ${book.languages.join(', ')}`);
  }
  lines.push('');
  lines.push('---');
  lines.push('');

  if (book.realityCheck) {
    const rc = book.realityCheck;
    lines.push(
      `## ${isPt ? 'Reality Check · Antes de Adotar' : 'Reality Check · Before You Use It'}`
    );
    lines.push('');
    lines.push(
      `- **${isPt ? 'Tipo real' : 'Readiness'}:** \`${rc.readinessKind}\` — ${resolveLocalizedText(rc.readinessExplanation, readingLanguage)}`
    );
    lines.push(
      `- **${isPt ? 'O que realmente faz' : 'What it actually does'}:** ${resolveLocalizedText(rc.whatItActuallyDoes, readingLanguage)}`
    );
    if (rc.externalRequirements.length > 0) {
      lines.push(
        `- **${isPt ? 'Contas, chaves & serviços externos' : 'External accounts, keys & services'}:** ${rc.externalRequirements.map((r) => `${r.name}${r.optional ? ` [${isPt ? 'opcional' : 'optional'}]` : ''} (\`${r.evidenceFile}\`)`).join('; ')}`
      );
    }
    if (rc.costSignals.length > 0) {
      lines.push(
        `- **${isPt ? 'Sinais de custo' : 'Cost signals'}:** ${rc.costSignals.map((c) => resolveLocalizedText(c, readingLanguage)).join(' ')}`
      );
    }
    if (rc.limitationsAndNotAutomated.length > 0) {
      lines.push(`- **${isPt ? 'Limitações & o que NÃO está automatizado' : 'Limitations & NOT automated'}:**`);
      for (const item of rc.limitationsAndNotAutomated) {
        lines.push(`  - ${resolveLocalizedText(item, readingLanguage)}`);
      }
    }
    if (rc.risksAndDomainCautions.length > 0) {
      for (const c of rc.risksAndDomainCautions) {
        lines.push(
          `> **[${c.severity === 'caution' ? 'CAUTION' : 'NOTE'} · ${c.domain}]** ${resolveLocalizedText(c.message, readingLanguage)}`
        );
      }
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  const chapterById = new Map(edition.chapters.map((ch) => [ch.id, ch]));

  for (const page of edition.pages) {
    lines.push(renderPageMarkdown(page, readingLanguage, chapterById));
    lines.push('---');
    lines.push('');
  }

  // Include compact comparison summary of the alternate perspective's chapter framing
  lines.push(
    `## ${isPt ? 'Resumo da Perspectiva Alternativa' : 'Alternate Perspective Summary'} (${otherPerspective === 'developer' ? 'Developer' : isPt ? 'Produto / Negócios' : 'Product / Business'})`
  );
  lines.push('');
  for (const ch of otherEdition.chapters) {
    lines.push(
      `- **${ch.number}. ${resolveLocalizedText(ch.title, readingLanguage)}:** ${resolveLocalizedText(ch.introduction, readingLanguage)}`
    );
  }
  if (book.limitations && book.limitations.length > 0) {
    lines.push('');
    lines.push(
      `**${isPt ? 'Limites da Evidência Disponível' : 'Limits of Available Evidence'}:** ${book.limitations
        .slice(0, 2)
        .map((lim) => resolveLocalizedText(lim, readingLanguage))
        .join(' ')}`
    );
  }
  lines.push('');

  return lines.join('\n').trim() + '\n';
}

export function downloadStoryBookMarkdown(
  book: StoryBook,
  perspective: ReadingPerspective = 'developer',
  readingLanguage?: string
): void {
  const markdown = exportStoryBookToMarkdown(book, perspective, readingLanguage);
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const filename = `${book.owner}-${book.repo}-${perspective}-book.md`
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-');

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
