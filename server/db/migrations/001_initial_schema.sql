-- Codebooks (The Developer Library) — Initial Production Schema
-- Privacy Invariant: NEVER store private repository data, source code, or OAuth tokens in SQL.

CREATE TABLE IF NOT EXISTS public_books_cache (
  repo_slug TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  book_json JSONB NOT NULL,
  last_head_sha TEXT,
  archetype_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_books_cache_updated_at
  ON public_books_cache (updated_at DESC);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  event_name TEXT NOT NULL,
  archetype_id TEXT,
  repo_visibility TEXT CHECK (repo_visibility IN ('public', 'private') OR repo_visibility IS NULL),
  -- Strictly NULL whenever repo_visibility = 'private' (enforced by application & DB check)
  public_repo_slug TEXT,
  reading_mode TEXT,
  reading_language TEXT,
  duration_ms INTEGER,
  user_hash TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_private_repo_slug
    CHECK (repo_visibility IS DISTINCT FROM 'private' OR public_repo_slug IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_event_name
  ON analytics_events (event_name, created_at DESC);

CREATE TABLE IF NOT EXISTS user_shelf_prefs (
  user_hash TEXT PRIMARY KEY,
  sort_mode TEXT NOT NULL DEFAULT 'recent',
  custom_order JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  theme_id TEXT NOT NULL DEFAULT 'study',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
