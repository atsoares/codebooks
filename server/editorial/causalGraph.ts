import type { DiscoveryItem } from '../../src/types/editorial';
import type { RawGitHubDataset } from '../github/githubClient';

export type CausalNodeKind = 'issue' | 'pull_request' | 'commit' | 'release';

export type CausalLinkType =
  | 'explicit_fix'
  | 'revert_chain'
  | 'supersedes'
  | 'explicit_reference'
  | 'subsystem_sequence';

export interface CausalNode {
  id: string; // e.g. "issue:123", "pr:456", "commit:abc1234", "release:v1.2.0"
  kind: CausalNodeKind;
  number?: number;
  identifier: string; // e.g. "Issue #123", "PR #456", "commit abc1234"
  title: string;
  date: string; // YYYY-MM-DD
  url: string;
  author?: string;
  subsystems?: string[];
}

export interface CausalEdge {
  fromId: string;
  toId: string;
  linkType: CausalLinkType;
  evidenceNote: string;
  verifiedDirect: boolean; // true for explicit #NNN/fix/revert/supersedes, false for subsystem co-location
}

export interface CausalArc {
  id: string;
  nodes: CausalNode[];
  edges: CausalEdge[];
  hasDirectCausalLinks: boolean;
  summary: string;
}

export interface RepositoryCausalGraph {
  nodes: CausalNode[];
  edges: CausalEdge[];
  arcs: CausalArc[];
  directEdgeCount: number;
}

function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function firstLine(text: string | null | undefined, max = 120): string {
  if (!text) return '';
  const line = text.replace(/\r\n/g, '\n').split('\n')[0]?.trim() ?? '';
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

interface ExtractedRef {
  number: number;
  linkType: Exclude<CausalLinkType, 'subsystem_sequence'>;
}

const FIX_REF_REGEX = /\b(?:fix(?:es|ed)?|close[sd]?|resolve[sd]?|address(?:es|ed)?)\s+#(\d{1,7})\b/gi;
const REVERT_REF_REGEX = /\brevert(?:s|ed|ing)?\b[^#\n]{0,40}#(\d{1,7})\b/gi;
const SUPERSEDES_REF_REGEX =
  /\b(?:supersed(?:es|ed|ing)|replac(?:es|ed|ing)|follow[\s-]?up(?:\s+to)?|alternative\s+to)\s+#(\d{1,7})\b/gi;
const GENERIC_REF_REGEX = /(?:^|[\s([/])#(\d{1,7})\b/g;

/**
 * Extracts typed `#NNN` cross-references from a PR, issue, commit, or release text.
 */
export function extractIssueReferences(text: string): ExtractedRef[] {
  if (!text) return [];
  const byNumber = new Map<number, Exclude<CausalLinkType, 'subsystem_sequence'>>();

  const record = (regex: RegExp, linkType: Exclude<CausalLinkType, 'subsystem_sequence'>) => {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const num = Number(match[1]);
      if (Number.isFinite(num) && num > 0 && !byNumber.has(num)) {
        byNumber.set(num, linkType);
      }
    }
  };

  // Precedence: revert > supersedes > fix > generic reference
  record(REVERT_REF_REGEX, 'revert_chain');
  record(SUPERSEDES_REF_REGEX, 'supersedes');
  record(FIX_REF_REGEX, 'explicit_fix');
  record(GENERIC_REF_REGEX, 'explicit_reference');

  return [...byNumber.entries()].map(([number, linkType]) => ({ number, linkType }));
}

const TRIVIAL_SUBSYSTEM_COMMIT_REGEX =
  /^(?:chore|build|builld|ci|deps|style|lint|format|typo|bump|dependabot|renovate|tests?)(?:\([^)]+\))?:/i;

function describeLink(
  linkType: CausalLinkType,
  from: CausalNode,
  to: CausalNode,
  sharedSubsystem?: string
): string {
  switch (linkType) {
    case 'explicit_fix':
      return `${from.identifier} fixes/closes ${to.identifier}.`;
    case 'revert_chain':
      return `${from.identifier} reverts ${to.identifier}.`;
    case 'supersedes':
      return `${from.identifier} supersedes ${to.identifier}.`;
    case 'explicit_reference':
      return `${from.identifier} references ${to.identifier}.`;
    case 'subsystem_sequence':
      return sharedSubsystem
        ? `Evolution checkpoint in \`${sharedSubsystem}\` after ${to.identifier}.`
        : `Evolution checkpoint following ${to.identifier}.`;
  }
}

/**
 * Builds a deterministic cross-artifact Causal Graph (T15) from a RawGitHubDataset.
 * Connects issues, PRs, commits, and releases via verified `#NNN` references,
 * revert/supersedes chains, and (when gitArchive is available) subsystem sequences.
 */
export function buildRepositoryCausalGraph(dataset: RawGitHubDataset): RepositoryCausalGraph {
  const nodeById = new Map<string, CausalNode>();
  const nodeByNumber = new Map<number, CausalNode>();
  const textByNodeId = new Map<string, string>();

  const registerNode = (node: CausalNode, rawText: string) => {
    if (!node.date || nodeById.has(node.id)) return;
    nodeById.set(node.id, node);
    if (node.number !== undefined && !nodeByNumber.has(node.number)) {
      nodeByNumber.set(node.number, node);
    }
    textByNodeId.set(node.id, rawText);
  };

  // 1. Register Issues
  for (const iss of dataset.issues) {
    registerNode(
      {
        id: `issue:${iss.number}`,
        kind: 'issue',
        number: iss.number,
        identifier: `Issue #${iss.number}`,
        title: firstLine(iss.title),
        date: shortDate(iss.created_at),
        url: iss.html_url,
        author: iss.user?.login,
      },
      `${iss.title}\n${(iss.body ?? '').slice(0, 1600)}`
    );
  }

  // 2. Register Pull Requests
  for (const pr of dataset.pulls) {
    registerNode(
      {
        id: `pr:${pr.number}`,
        kind: 'pull_request',
        number: pr.number,
        identifier: `PR #${pr.number}`,
        title: firstLine(pr.title),
        date: shortDate(pr.merged_at ?? pr.created_at),
        url: pr.html_url,
        author: pr.user?.login,
      },
      `${pr.title}\n${(pr.body ?? '').slice(0, 1600)}`
    );
  }

  // 3. Register targeted migration & incident search results
  for (const item of [...(dataset.migrationEvidence ?? []), ...(dataset.incidentEvidence ?? [])]) {
    const isPr = Boolean(item.pull_request);
    registerNode(
      {
        id: `${isPr ? 'pr' : 'issue'}:${item.number}`,
        kind: isPr ? 'pull_request' : 'issue',
        number: item.number,
        identifier: `${isPr ? 'PR' : 'Issue'} #${item.number}`,
        title: firstLine(item.title),
        date: shortDate(item.closed_at ?? item.created_at),
        url: item.html_url,
        author: item.user?.login,
      },
      `${item.title}\n${(item.body ?? '').slice(0, 1600)}`
    );
  }

  // 4. Register historical & structural commits
  for (const c of [...(dataset.historicalCommits ?? []), ...dataset.commits]) {
    const shortSha = c.sha.slice(0, 7);
    registerNode(
      {
        id: `commit:${shortSha}`,
        kind: 'commit',
        identifier: `commit ${shortSha}`,
        title: firstLine(c.commit.message),
        date: shortDate(c.commit.author?.date),
        url: c.html_url,
        author: c.author?.login ?? c.commit.author?.name,
      },
      c.commit.message.slice(0, 800)
    );
  }

  for (const ev of [
    ...(dataset.gitArchive?.magnitudeCheckpoints ?? []),
    ...(dataset.gitArchive?.structuralRenames ?? []),
    ...(dataset.gitArchive?.structuralDeletions ?? []),
  ]) {
    registerNode(
      {
        id: `commit:${ev.shortSha}`,
        kind: 'commit',
        identifier: `commit ${ev.shortSha}`,
        title: firstLine(ev.subject),
        date: ev.date,
        url: ev.url,
        author: ev.author,
        subsystems: ev.topSubsystems,
      },
      ev.subject
    );
  }

  // 5. Register Releases
  for (const rel of dataset.releases) {
    registerNode(
      {
        id: `release:${rel.tag_name}`,
        kind: 'release',
        identifier: rel.tag_name,
        title: firstLine(rel.name?.trim() || rel.tag_name),
        date: shortDate(rel.published_at ?? rel.created_at),
        url: rel.html_url,
      },
      `${rel.name ?? ''}\n${(rel.body ?? '').slice(0, 2000)}`
    );
  }

  // Build edges
  const edges: CausalEdge[] = [];
  const edgeKeys = new Set<string>();

  const addEdge = (
    from: CausalNode,
    to: CausalNode,
    linkType: CausalLinkType,
    verifiedDirect: boolean,
    sharedSubsystem?: string
  ) => {
    if (from.id === to.id) return;
    const key = `${from.id}->${to.id}:${linkType}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({
      fromId: from.id,
      toId: to.id,
      linkType,
      evidenceNote: describeLink(linkType, from, to, sharedSubsystem),
      verifiedDirect,
    });
  };

  // Pass 1: Explicit #NNN references across all nodes
  // Exclude trivial administrative merge-commit -> own PR bookkeeping ("Merge pull request #28" -> PR #28)
  const MERGE_PR_SUBJECT_REGEX = /^Merge pull request #(\d+)\b/i;
  for (const node of nodeById.values()) {
    const mergeMatch = node.kind === 'commit' ? node.title.match(MERGE_PR_SUBJECT_REGEX) : null;
    const ownMergedPrNum = mergeMatch ? Number(mergeMatch[1]) : null;
    const text = textByNodeId.get(node.id) ?? '';
    const refs = extractIssueReferences(text);
    for (const ref of refs) {
      if (node.number !== undefined && ref.number === node.number) continue;
      if (ownMergedPrNum !== null && ref.number === ownMergedPrNum) continue;
      const target = nodeByNumber.get(ref.number);
      if (!target) continue;
      addEdge(node, target, ref.linkType, true);
    }
  }

  // Pass 2: Subsystem temporal sequence among substantive gitArchive structural commits (excluding chore/build/test noise)
  const nodesWithSubsystems = [...nodeById.values()]
    .filter(
      (n) =>
        (n.subsystems?.length ?? 0) > 0 &&
        !TRIVIAL_SUBSYSTEM_COMMIT_REGEX.test(n.title.trim())
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const lastBySubsystem = new Map<string, CausalNode>();
  for (const node of nodesWithSubsystems) {
    const primarySub = node.subsystems?.[0];
    if (!primarySub || primarySub === '(root)') continue;
    const prev = lastBySubsystem.get(primarySub);
    if (prev && prev.id !== node.id && prev.date !== node.date) {
      addEdge(node, prev, 'subsystem_sequence', false, primarySub);
    }
    lastBySubsystem.set(primarySub, node);
  }

  // Group connected components into chronological CausalArcs
  const adjacency = new Map<string, Set<string>>();
  for (const edge of edges) {
    if (!adjacency.has(edge.fromId)) adjacency.set(edge.fromId, new Set());
    if (!adjacency.has(edge.toId)) adjacency.set(edge.toId, new Set());
    adjacency.get(edge.fromId)!.add(edge.toId);
    adjacency.get(edge.toId)!.add(edge.fromId);
  }

  const visited = new Set<string>();
  const arcs: CausalArc[] = [];
  let arcIdx = 1;

  for (const nodeId of adjacency.keys()) {
    if (visited.has(nodeId)) continue;
    const compIds = new Set<string>();
    const queue = [nodeId];
    visited.add(nodeId);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      compIds.add(curr);
      for (const next of adjacency.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    const compNodes = [...compIds]
      .map((id) => nodeById.get(id))
      .filter((n): n is CausalNode => Boolean(n))
      .sort((a, b) => a.date.localeCompare(b.date));

    const compEdges = edges.filter((e) => compIds.has(e.fromId) && compIds.has(e.toId));
    if (compNodes.length < 2 || compEdges.length === 0) continue;

    const hasDirectCausalLinks = compEdges.some((e) => e.verifiedDirect);
    const first = compNodes[0];
    const last = compNodes[compNodes.length - 1];
    const primarySub = compNodes.find((n) => n.subsystems?.[0])?.subsystems?.[0];
    const summary = hasDirectCausalLinks
      ? `Verified cross-artifact chain (${compNodes.length} events, ${first.date} → ${last.date}): ${first.identifier} connects through explicit GitHub references to ${last.identifier}.`
      : `Co-located evolution in ${primarySub ? `\`${primarySub}\`` : 'a shared module'} across ${compNodes.length} changes (${first.date} → ${last.date}), progressing from ${first.identifier} to ${last.identifier}.`;

    arcs.push({
      id: `arc-${arcIdx++}`,
      nodes: compNodes.slice(0, 6),
      edges: compEdges.slice(0, 6),
      hasDirectCausalLinks,
      summary,
    });
  }

  // Prioritize arcs with direct causal links and more connected nodes
  arcs.sort(
    (a, b) =>
      Number(b.hasDirectCausalLinks) - Number(a.hasDirectCausalLinks) ||
      b.edges.length - a.edges.length ||
      b.nodes.length - a.nodes.length
  );

  return {
    nodes: [...nodeById.values()],
    edges,
    arcs,
    directEdgeCount: edges.filter((e) => e.verifiedDirect).length,
  };
}

/**
 * Finds the strongest CausalArc connected to a given DiscoveryItem via shared URLs or identifiers.
 */
export function findCausalArcForDiscovery(
  graph: RepositoryCausalGraph,
  discovery: DiscoveryItem
): CausalArc | null {
  const discoveryUrls = new Set(discovery.evidence.map((e) => e.url));
  const discoveryIds = new Set(discovery.evidence.map((e) => e.identifier.toLowerCase()));

  let bestArc: CausalArc | null = null;
  let bestScore = 0;

  for (const arc of graph.arcs) {
    let overlap = 0;
    for (const node of arc.nodes) {
      if (discoveryUrls.has(node.url) || discoveryIds.has(node.identifier.toLowerCase())) {
        overlap += 1;
      }
    }
    if (overlap === 0) continue;
    const score = overlap * 10 + (arc.hasDirectCausalLinks ? 5 : 0) + arc.edges.length;
    if (score > bestScore) {
      bestScore = score;
      bestArc = arc;
    }
  }

  return bestArc;
}
