import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ALLOWED_SECTIONS,
  RepoAccessService,
  RepoSecurityError,
  TEMPLATE_MAP,
} from './repoAccess';

describe('RepoAccessService — Confinement & Security (T2.1)', () => {
  let tmpRoot: string;
  let outsideFile: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorm-gba-test-'));
    outsideFile = path.join(os.tmpdir(), `outside-secret-${Date.now()}.md`);
    fs.writeFileSync(outsideFile, '# Outside Secret\n', 'utf8');

    fs.mkdirSync(path.join(tmpRoot, 'templates'), { recursive: true });
    for (const section of ALLOWED_SECTIONS) {
      fs.mkdirSync(path.join(tmpRoot, section), { recursive: true });
      fs.writeFileSync(
        path.join(tmpRoot, 'templates', TEMPLATE_MAP[section]),
        `# Template ${section}\n`,
        'utf8'
      );
    }

    fs.writeFileSync(
      path.join(tmpRoot, 'studies', '2026-12-15-test-study.md'),
      '# Study Note — Test\n\nConteúdo real.\n',
      'utf8'
    );
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    if (fs.existsSync(outsideFile)) {
      fs.unlinkSync(outsideFile);
    }
  });

  it('reads templates and entries from the 5 allowed folders', () => {
    const repo = new RepoAccessService(tmpRoot);
    const templates = repo.readTemplates();
    expect(Object.keys(templates).sort()).toEqual([...ALLOWED_SECTIONS].sort());
    expect(templates.studies).toContain('# Template studies');

    const entries = repo.listEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].section).toBe('studies');
    expect(entries[0].filename).toBe('2026-12-15-test-study.md');
    expect(entries[0].title).toBe('Study Note — Test');
  });

  it('blocks path traversal attempts (".." and absolute paths)', () => {
    const repo = new RepoAccessService(tmpRoot);
    expect(() => repo.resolveConfinedPath('..', 'outside.md')).toThrow(RepoSecurityError);
    expect(() => repo.resolveConfinedPath('studies', '..', '..', 'secret.md')).toThrow(
      RepoSecurityError
    );
    expect(() => repo.resolveConfinedPath(outsideFile)).toThrow(RepoSecurityError);
  });

  it('blocks writing to unauthorized sections or invalid filenames', () => {
    const repo = new RepoAccessService(tmpRoot);

    expect(() =>
      repo.writeConfirmedEntry(
        'templates' as unknown as 'studies',
        '2026-12-15-bad.md',
        '# Nope'
      )
    ).toThrow(RepoSecurityError);

    expect(() =>
      repo.writeConfirmedEntry('studies', '../escape.md', '# Nope')
    ).toThrow(RepoSecurityError);

    expect(() =>
      repo.writeConfirmedEntry('studies', 'invalid-filename.md', '# Nope')
    ).toThrow(RepoSecurityError);

    expect(() =>
      repo.writeConfirmedEntry('reviews', '2026-12-15-not-a-week.md', '# Nope')
    ).toThrow(RepoSecurityError);

    expect(() =>
      repo.writeConfirmedEntry('reviews', '2026-W99.md', '# Nope')
    ).toThrow(RepoSecurityError);
  });

  it('writes valid confirmed entries cleanly without creating temp files in content folders', () => {
    const repo = new RepoAccessService(tmpRoot);

    const writtenStudy = repo.writeConfirmedEntry(
      'studies',
      '2026-12-15-new-note.md',
      '# Study Note — New Note\n\nTexto confirmado.'
    );
    expect(writtenStudy.filename).toBe('2026-12-15-new-note.md');

    const writtenReview = repo.writeConfirmedEntry(
      'reviews',
      '2026-W51.md',
      '# Weekly Review — 2026-W51\n\nDecisões da semana.'
    );
    expect(writtenReview.filename).toBe('2026-W51.md');

    const studyFiles = fs.readdirSync(path.join(tmpRoot, 'studies'));
    expect(studyFiles.sort()).toEqual([
      '2026-12-15-new-note.md',
      '2026-12-15-test-study.md',
    ]);
  });
});
