/**
 * Deterministic Trending Benchmark Audit (`npm run audit:trending`).
 * Fetches the live GitHub Trending list, classifies archetypes, and prints a
 * concise engineering readiness report so we can continuously sharpen the engine.
 */
import 'dotenv/config';
import { fetchTrendingGitHubRepos } from '../server/github/trendingClient';
import { fetchLiveGitHubDataset } from '../server/github/githubClient';
import { classifyRepositoryArchetype } from '../server/editorial/repositoryArchetype';
import { generateStoryBookFromLiveGitHub } from '../server/github/bookGenerator';

async function main() {
  const limit = Number(process.argv[2] ?? 5);
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;
  const trending = await fetchTrendingGitHubRepos({ authToken: token });
  const sample = trending.slice(0, Math.max(1, Math.min(15, limit)));

  console.log(`\n=== Codebooks Engine Audit — Top ${sample.length} GitHub Trending ===\n`);

  for (const item of sample) {
    try {
      const dataset = await fetchLiveGitHubDataset(item.owner, item.repo, { authToken: token });
      const archetype = classifyRepositoryArchetype(dataset);
      const { book } = generateStoryBookFromLiveGitHub(dataset);
      const chapters = book.editions.developer.chapters.length;
      const pages = book.editions.developer.pages.length;
      const qg = book.qualityReport?.score ?? 0;

      console.log(
        `#${String(item.rank).padStart(2, '0')} ${item.fullName.padEnd(36)} | ${archetype.id.padEnd(25)} | ${String(chapters).padStart(2)} ch · ${String(pages).padStart(2)} pp | QG ${qg}/100`
      );
    } catch (err) {
      console.log(
        `#${String(item.rank).padStart(2, '0')} ${item.fullName.padEnd(36)} | ERROR: ${err instanceof Error ? err.message : 'unknown'}`
      );
    }
  }
  console.log('');
}

void main();
