import { describe, expect, it } from 'vitest';
import { translateEditorialStringToPtBr } from '../../server/editorial/ptBrEditorial';
import { generateStoryBookFromLiveGitHub } from '../../server/github/bookGenerator';
import { getCuratedFallbackBook } from '../../server/github/curatedFallbacks';
import type { RawGitHubDataset } from '../../server/github/githubClient';
import { resolveLocalizedText } from '../types/storybook';
import { exportStoryBookToMarkdown } from './exportBookMarkdown';
import { bilingual, classificationLabel, uiCopy } from './i18n';

describe('Bilingual EN / PT-BR support (Option 1 — deterministic)', () => {
  it('resolves EN by default and PT-BR when selected', () => {
    const text = bilingual('Table of Contents', 'Sumário');
    expect(resolveLocalizedText(text)).toBe('Table of Contents');
    expect(resolveLocalizedText(text, 'en')).toBe('Table of Contents');
    expect(resolveLocalizedText(text, 'pt-BR')).toBe('Sumário');
    expect(resolveLocalizedText(text, 'es')).toBe('Table of Contents');
  });

  it('localizes UI copy and evidence classification tags', () => {
    expect(uiCopy('en').tableOfContents).toBe('Table of Contents');
    expect(uiCopy('pt-BR').tableOfContents).toBe('Sumário');
    expect(classificationLabel('verified_fact', 'en')).toBe('Verified Fact');
    expect(classificationLabel('verified_fact', 'pt-BR')).toBe('Fato Verificado');
  });

  it('generates PT-BR translations on composed StoryBook pages without external calls', () => {
    const minimalDataset: RawGitHubDataset = {
      repo: {
        name: 'sample-engine',
        full_name: 'acme/sample-engine',
        html_url: 'https://github.com/acme/sample-engine',
        description: 'A deterministic sample engine.',
        language: 'TypeScript',
        stargazers_count: 42,
        forks_count: 5,
        open_issues_count: 1,
        created_at: '2024-01-10T00:00:00Z',
        updated_at: '2026-01-10T00:00:00Z',
        pushed_at: '2026-01-10T00:00:00Z',
        topics: ['typescript'],
        default_branch: 'main',
        owner: { login: 'acme', avatar_url: '', html_url: 'https://github.com/acme' },
      },
      readmeExcerpt: 'Sample Engine solves deterministic book generation.',
      topLevelEntries: [{ name: 'src', path: 'src', type: 'dir' }],
      docsEntries: [],
      proposalEntries: [],
      manifestSummary: null,
      architectureDoc: null,
      changelogDoc: null,
      anchorDiscussions: [],
      closedUnmergedComments: [],
      latestEvidenceDate: '2026-01-10',
      languages: ['TypeScript'],
      pulls: [],
      issues: [],
      commits: [],
      historicalCommits: [],
      renameCommits: [],
      deletionCommits: [],
      migrationEvidence: [],
      incidentEvidence: [],
      gitArchive: null,
      releases: [],
      contributors: [
        {
          login: 'alice',
          avatar_url: '',
          html_url: 'https://github.com/alice',
          contributions: 15,
        },
      ],
      limitations: ['Public REST archive sample only.'],
    };

    const book = generateStoryBookFromLiveGitHub(minimalDataset);
    expect(book.availableReadingLanguages).toEqual(['en', 'pt-BR']);
    expect(resolveLocalizedText(book.title, 'en')).toBe('The Story of Sample Engine');
    expect(resolveLocalizedText(book.title, 'pt-BR')).toBe('A História de Sample Engine');

    const tocPage = book.editions.developer.pages.find((p) => p.layout === 'table-of-contents');
    expect(tocPage).toBeDefined();
    expect(resolveLocalizedText(tocPage!.headline, 'pt-BR')).toBe('Sumário');

    const refPage = book.editions.developer.pages.find((p) => p.layout === 'reference-index');
    expect(refPage).toBeDefined();
    expect(resolveLocalizedText(refPage!.headline, 'pt-BR')).toBe('Índice de Referências');
  });

  it('renders curated fallback books and Markdown export in PT-BR', () => {
    const reactBook = getCuratedFallbackBook('reactjs', 'rfcs');
    expect(reactBook).not.toBeNull();
    expect(resolveLocalizedText(reactBook!.title, 'pt-BR')).toBe('A Evolução do React');

    const mdPt = exportStoryBookToMarkdown(reactBook!, 'developer', 'pt-BR');
    expect(mdPt).toContain('# A Evolução do React');
    expect(mdPt).toContain('## Página 5 — Equilibrando Expressividade com Semântica Previsível');
    expect(mdPt).toContain('**Questão / Proposta:**');
    expect(mdPt).toContain('**Decisão Registrada:**');
  });

  it('translates dynamic chapter titles, known book titles, and highlighted hypotheses to PT-BR', () => {
    expect(translateEditorialStringToPtBr('The Evolution of React')).toBe('A Evolução do React');
    expect(
      translateEditorialStringToPtBr('The Problem Space & Structural Identity of rfcs')
    ).toBe('O Espaço do Problema & Identidade Estrutural de rfcs');
    expect(
      translateEditorialStringToPtBr(
        'Created in 2017, reactjs/rfcs frames a concrete engineering problem in its README and reflects that scope across its top-level module structure.'
      )
    ).toBe(
      'Criado em 2017, reactjs/rfcs define um problema concreto de engenharia em seu README e reflete esse escopo na estrutura de módulos principais.'
    );
    expect(
      translateEditorialStringToPtBr(
        'The documented user/developer problem the project exists to solve.'
      )
    ).toBe('O problema documentado de usuário/desenvolvedor que o projeto existe para resolver.');
  });
});
