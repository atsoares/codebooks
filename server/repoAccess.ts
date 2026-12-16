import fs from 'node:fs';
import path from 'node:path';

export const ALLOWED_SECTIONS = [
  'studies',
  'experiments',
  'articles',
  'videos',
  'reviews',
] as const;

export type JournalSection = (typeof ALLOWED_SECTIONS)[number];

export const TEMPLATE_MAP: Record<JournalSection, string> = {
  studies: 'study-note.template.md',
  experiments: 'experiment.template.md',
  articles: 'article.template.md',
  videos: 'video.template.md',
  reviews: 'weekly-review.template.md',
};

const DATED_ENTRY_REGEX = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const WEEKLY_REVIEW_REGEX = /^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])\.md$/;

export interface JournalEntry {
  section: JournalSection;
  filename: string;
  title: string;
  markdown: string;
  updatedAt: string;
}

export class RepoSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RepoSecurityError';
  }
}

function normalizeForComparison(p: string): string {
  const normalized = path.resolve(p);
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function isInsideRoot(rootReal: string, candidate: string): boolean {
  const rootCmp = normalizeForComparison(rootReal);
  const candCmp = normalizeForComparison(candidate);
  if (candCmp === rootCmp) return true;
  const prefix = rootCmp.endsWith(path.sep) ? rootCmp : `${rootCmp}${path.sep}`;
  return candCmp.startsWith(prefix);
}

export function isValidSection(value: string): value is JournalSection {
  return (ALLOWED_SECTIONS as readonly string[]).includes(value);
}

export function isValidFilenameForSection(
  section: JournalSection,
  filename: string
): boolean {
  if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('\0')) {
    return false;
  }
  if (section === 'reviews') {
    return WEEKLY_REVIEW_REGEX.test(filename);
  }
  return DATED_ENTRY_REGEX.test(filename);
}

function extractTitle(markdown: string, fallbackFilename: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  if (match && match[1].trim()) {
    return match[1].trim();
  }
  return fallbackFilename.replace(/\.md$/i, '');
}

export class RepoAccessService {
  private readonly rootReal: string;

  constructor(repoPath: string) {
    if (!repoPath || !repoPath.trim()) {
      throw new RepoSecurityError('JOURNAL_REPO_PATH não configurado.');
    }
    const resolved = path.resolve(repoPath);
    if (!fs.existsSync(resolved)) {
      throw new RepoSecurityError(`Repositório alvo não encontrado: ${resolved}`);
    }
    this.rootReal = fs.realpathSync(resolved);
  }

  getRootPath(): string {
    return this.rootReal;
  }

  /**
   * Resolves a path strictly inside the confirmed repository root, rejecting
   * traversal (".."), null bytes, and symlinks/junctions escaping the root.
   */
  resolveConfinedPath(...segments: string[]): string {
    for (const seg of segments) {
      if (!seg || seg.includes('\0') || seg.includes('..') || path.isAbsolute(seg)) {
        throw new RepoSecurityError(`Segmento de caminho inválido: ${seg}`);
      }
    }

    const candidate = path.resolve(this.rootReal, ...segments);
    if (!isInsideRoot(this.rootReal, candidate)) {
      throw new RepoSecurityError('Acesso negado: caminho fora do repositório configurado.');
    }

    // Explicitly reject any symlink (including dangling symlinks) at the target path
    try {
      const lstat = fs.lstatSync(candidate);
      if (lstat.isSymbolicLink()) {
        throw new RepoSecurityError('Acesso negado: symlinks não são permitidos.');
      }
      const realCandidate = fs.realpathSync(candidate);
      if (!isInsideRoot(this.rootReal, realCandidate)) {
        throw new RepoSecurityError('Acesso negado: caminho fora do repositório.');
      }
      return realCandidate;
    } catch (err) {
      if (err instanceof RepoSecurityError) throw err;
      // ENOENT: target does not exist yet — verify parent directory confinement
    }

    const parent = path.dirname(candidate);
    if (fs.existsSync(parent)) {
      const realParent = fs.realpathSync(parent);
      if (!isInsideRoot(this.rootReal, realParent)) {
        throw new RepoSecurityError('Acesso negado: diretório pai escapa do repositório.');
      }
      return path.join(realParent, path.basename(candidate));
    }

    throw new RepoSecurityError('Diretório de destino inexistente no repositório.');
  }

  readTemplates(): Record<JournalSection, string> {
    const result = {} as Record<JournalSection, string>;
    for (const section of ALLOWED_SECTIONS) {
      const templateFile = TEMPLATE_MAP[section];
      const fullPath = this.resolveConfinedPath('templates', templateFile);
      result[section] = fs.readFileSync(fullPath, 'utf8');
    }
    return result;
  }

  readTemplate(section: JournalSection): string {
    if (!isValidSection(section)) {
      throw new RepoSecurityError(`Seção não autorizada: ${String(section)}`);
    }
    const fullPath = this.resolveConfinedPath('templates', TEMPLATE_MAP[section]);
    return fs.readFileSync(fullPath, 'utf8');
  }

  listEntries(filterSection?: JournalSection): JournalEntry[] {
    const sectionsToRead = filterSection ? [filterSection] : [...ALLOWED_SECTIONS];
    const entries: JournalEntry[] = [];

    for (const section of sectionsToRead) {
      if (!isValidSection(section)) {
        throw new RepoSecurityError(`Seção não autorizada: ${String(section)}`);
      }
      const dirPath = this.resolveConfinedPath(section);
      if (!fs.existsSync(dirPath)) continue;

      const dirItems = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const item of dirItems) {
        if (!item.name.endsWith('.md')) continue;
        // Skip hidden/temp files
        if (item.name.startsWith('.')) continue;

        let filePath: string;
        try {
          filePath = this.resolveConfinedPath(section, item.name);
        } catch {
          // Skip any symlink escaping root
          continue;
        }

        const stat = fs.statSync(filePath);
        if (!stat.isFile()) continue;

        const markdown = fs.readFileSync(filePath, 'utf8');
        entries.push({
          section,
          filename: item.name,
          title: extractTitle(markdown, item.name),
          markdown,
          updatedAt: stat.mtime.toISOString(),
        });
      }
    }

    // Sort newest first by filename (YYYY-MM-DD / YYYY-Www lexicographical order)
    entries.sort((a, b) => b.filename.localeCompare(a.filename));
    return entries;
  }

  /**
   * Writes a confirmed Markdown entry directly into one of the 5 allowed folders.
   * Never creates temporary files inside content folders to keep git status clean.
   */
  writeConfirmedEntry(
    section: JournalSection,
    filename: string,
    markdownContent: string
  ): JournalEntry {
    if (!isValidSection(section)) {
      throw new RepoSecurityError(`Seção não autorizada para escrita: ${String(section)}`);
    }
    if (!isValidFilenameForSection(section, filename)) {
      throw new RepoSecurityError(
        `Nome de arquivo inválido para ${section}/: ${filename}`
      );
    }

    const targetPath = this.resolveConfinedPath(section, filename);
    const normalized = `${markdownContent.replace(/\r\n/g, '\n').trimEnd()}\n`;
    fs.writeFileSync(targetPath, normalized, 'utf8');

    const stat = fs.statSync(targetPath);
    return {
      section,
      filename,
      title: extractTitle(normalized, filename),
      markdown: normalized,
      updatedAt: stat.mtime.toISOString(),
    };
  }
}
