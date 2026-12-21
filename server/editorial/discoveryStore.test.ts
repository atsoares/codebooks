import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DiscoveryItem } from '../../src/types/editorial';
import { DiscoveryEntityStore } from './discoveryStore';

function makeSampleDiscovery(id: string, title: string): DiscoveryItem {
  return {
    id,
    title,
    category: 'architectural_evolution',
    status: 'investigating',
    editorialHypothesis: 'The evolution of the extension system reveals isolation constraints.',
    discoverySummary: 'Connected extension host issues and PRs.',
    whyItMatters: 'Shapes API boundaries and stability.',
    evidence: [
      {
        id: 'ev-1',
        sourceType: 'issue',
        identifier: 'Issue #519',
        url: 'https://github.com/microsoft/vscode/issues/519',
        summary: 'Extension host discussion',
        role: 'direct',
        proves: 'Public discussion on extension isolation.',
        doesNotProve: 'Internal roadmap.',
      },
    ],
    evidenceLimitations: ['Needs deeper review comments.'],
    scores: {
      historicalSignificance: 5,
      technicalOrProductDepth: 5,
      evidenceStrength: 3,
      narrativePotential: 5,
      readerValue: 5,
      originality: 4,
      researchPotential: 5,
      total: 32,
      classification: 'Strong',
    },
    perspectiveRelevance: {
      developer: { relevant: true, angle: 'IPC isolation', score: 5 },
      product: { relevant: true, angle: 'Ecosystem reach', score: 4 },
    },
    researchGaps: ['Verify original IPC commit'],
    recommendedResearch: ['Inspect PR #519'],
    chapterPotential: {
      format: 'architectural-investigation',
      placement: 'standalone-chapter',
      outline: ['Problem', 'Isolation', 'Trade-offs'],
      readerTakeaway: 'Extensibility shaped process boundaries.',
    },
    relatedDiscoveryIds: ['DISC-002'],
  };
}

describe('DiscoveryEntityStore — Independent Discovery Entities', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'discovery-entities-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('stores each discovery as an independent DISC-NNN.json entity with full schema', () => {
    const store = new DiscoveryEntityStore(tmpDir);
    const saved = store.saveAll('microsoft', 'vscode', [
      makeSampleDiscovery('DISC-001', 'The Hidden Complexity of Extensibility'),
      makeSampleDiscovery('DISC-002', 'Workbench Rendering Evolution'),
    ]);

    expect(saved).toHaveLength(2);
    expect(
      fs.existsSync(path.join(tmpDir, 'microsoft__vscode', 'DISC-001.json'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(tmpDir, 'microsoft__vscode', 'DISC-002.json'))
    ).toBe(true);

    const disc1 = store.getById('microsoft', 'vscode', 'DISC-001');
    expect(disc1).not.toBeNull();
    expect(disc1?.discovery_id).toBe('DISC-001');
    expect(disc1?.status).toBe('investigating');
    expect(disc1?.perspectives).toEqual({ developer: true, product_business: true });
    expect(disc1?.scores.historical_significance).toBe(5);
    expect(disc1?.chapter_recommendation).toBe('standalone');
    expect(disc1?.approved_for_writing).toBe(false);
  });

  it('supports independent status and approved_for_writing updates and rejects invalid IDs', () => {
    const store = new DiscoveryEntityStore(tmpDir);
    store.saveAll('microsoft', 'vscode', [
      makeSampleDiscovery('DISC-001', 'The Hidden Complexity of Extensibility'),
    ]);

    const updated = store.update('microsoft', 'vscode', 'DISC-001', {
      status: 'chapter_ready',
      approved_for_writing: true,
    });
    expect(updated?.status).toBe('chapter_ready');
    expect(updated?.approved_for_writing).toBe(true);

    expect(() => store.getById('microsoft', 'vscode', '../escape')).toThrow();
  });
});
