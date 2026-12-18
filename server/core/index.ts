/**
 * Public Application Core entrypoint.
 * Storage-agnostic, auth-agnostic, and free of any Cloud or filesystem-specific coupling.
 * Both the local open-source runner and future Cloud/Enterprise apps import from here.
 */
export type {
  BookRepository,
  DiscoveryEntityPatch,
  DiscoveryRepository,
} from './repositories';
export {
  cleanExcerpt,
  extractReadmePurpose,
  runEditorialDiscovery,
} from '../editorial/discoveryEngine';
export { buildEditorialBookPlan } from '../editorial/planningEngine';
export { composePerspectiveEdition } from '../editorial/bookComposer';
export { evaluateBookQuality } from '../editorial/qualityGate';
export {
  deriveVisualIdentity,
  generateStoryBookFromLiveGitHub,
} from '../github/bookGenerator';
export {
  fetchLiveGitHubDataset,
  GitHubApiError,
  parseManifestContent,
  type GitHubFetchOptions,
  type RawGitHubDataset,
  type RepoDocExcerpt,
  type RepoManifestSummary,
} from '../github/githubClient';
export { parseGitHubRepoUrl } from '../github/urlParser';
