import type {
  ChapterRecommendationShort,
  DiscoveryEntity,
  DiscoveryItem,
  DiscoveryStatus,
} from '../../src/types/editorial';
import type { StoryBook } from '../../src/types/storybook';

export interface DiscoveryEntityPatch {
  status?: DiscoveryStatus;
  approved_for_writing?: boolean;
  chapter_recommendation?: ChapterRecommendationShort;
}

/**
 * Storage-agnostic contract for persisting generated StoryBooks.
 * - Local open-source mode: implemented by file-backed BookCacheStore.
 * - Future Cloud/Enterprise mode: implemented by Postgres/S3/R2 repositories with tenant isolation.
 */
export interface BookRepository {
  get(owner: string, repo: string): StoryBook | null | Promise<StoryBook | null>;
  save(owner: string, repo: string, book: StoryBook): void | Promise<void>;
  listAll(): StoryBook[] | Promise<StoryBook[]>;
}

/**
 * Storage-agnostic contract for persisting first-class DiscoveryEntity records (DISC-NNN).
 * - Local open-source mode: implemented by file-backed DiscoveryEntityStore.
 * - Future Cloud/Enterprise mode: implemented by relational/document repositories without altering Core.
 */
export interface DiscoveryRepository {
  saveAll(
    owner: string,
    repo: string,
    items: DiscoveryItem[]
  ): DiscoveryEntity[] | Promise<DiscoveryEntity[]>;
  list(owner: string, repo: string): DiscoveryEntity[] | Promise<DiscoveryEntity[]>;
  getById(
    owner: string,
    repo: string,
    discoveryId: string
  ): DiscoveryEntity | null | Promise<DiscoveryEntity | null>;
  update(
    owner: string,
    repo: string,
    discoveryId: string,
    patch: DiscoveryEntityPatch
  ): DiscoveryEntity | null | Promise<DiscoveryEntity | null>;
}
