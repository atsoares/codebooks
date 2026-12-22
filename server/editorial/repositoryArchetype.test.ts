import { describe, expect, it } from 'vitest';
import { buildStackInspection, parsePomXml } from '../github/stackInspector';
import { classifyRepositoryArchetype } from './repositoryArchetype';
import { runEditorialDiscovery } from './discoveryEngine';
import type { RawGitHubDataset } from '../github/githubClient';

const SAMPLE_POM_XML = `
<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.0.4</version>
  </parent>
  <artifactId>holidayApi</artifactId>
  <properties>
    <java.version>17</java.version>
  </properties>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springdoc</groupId>
      <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    </dependency>
  </dependencies>
</project>
`;

function buildHolidayApiDataset(): RawGitHubDataset {
  const pomInfo = parsePomXml(SAMPLE_POM_XML);
  const stackInspection = buildStackInspection({
    treePaths: [
      'pom.xml',
      'Dockerfile',
      'docker-compose.yml',
      'README.md',
      'src/main/java/com/example/holiday/controller/HolidayController.java',
      'src/main/java/com/example/holiday/service/HolidayService.java',
      'src/main/java/com/example/holiday/client/HolidayClient.java',
      'src/main/java/com/example/holiday/model/HolidayResponse.java',
      'src/test/java/com/example/holiday/HolidayControllerTest.java',
      'src/test/java/com/example/holiday/HolidayClientTest.java',
    ],
    readme:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day. http://localhost:8080/api/holiday?date=2023-03-04&countryCode1=BR&countryCode2=PL',
    manifestDependencies: pomInfo.dependencies,
    pomInfo,
    dockerfileRaw: 'FROM openjdk:17-jdk-slim\nEXPOSE 8080\nENTRYPOINT ["java","-jar","app.jar"]',
    composeRaw: 'services:\n  api:\n    ports:\n      - "8080:8080"\n',
    sourceSnippets: {
      'src/main/java/com/example/holiday/controller/HolidayController.java':
        '@RestController\n@RequestMapping("/api")\npublic class HolidayController { @GetMapping("/holiday") public Object get() { return null; } }',
      'src/main/java/com/example/holiday/client/HolidayClient.java':
        'public class HolidayClient { private final RestTemplate restTemplate = new RestTemplate(); }',
    },
  });

  return {
    repo: {
      name: 'holidayApi',
      full_name: 'atsoares/holidayApi',
      owner: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      html_url: 'https://github.com/atsoares/holidayApi',
      description: 'RestAPI consuming external API to retrieve common holidays',
      created_at: '2023-03-01T10:00:00Z',
      updated_at: '2023-03-10T10:00:00Z',
      pushed_at: '2023-03-10T10:00:00Z',
      language: 'Java',
      stargazers_count: 0,
      forks_count: 0,
      open_issues_count: 0,
      default_branch: 'main',
    },
    readmeExcerpt:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day in different countries.',
    readme:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day in different countries.',
    topLevelEntries: [
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'pom.xml', path: 'pom.xml', type: 'file' },
      { name: 'Dockerfile', path: 'Dockerfile', type: 'file' },
      { name: 'docker-compose.yml', path: 'docker-compose.yml', type: 'file' },
    ],
    manifestSummary: {
      fileName: 'pom.xml',
      url: 'https://github.com/atsoares/holidayApi/blob/main/pom.xml',
      ecosystem: 'java',
      packageName: 'holidayApi',
      workspaces: [],
      dependencies: pomInfo.dependencies,
      scripts: ['mvn test', 'mvn package'],
    },
    stackInspection,
    languages: ['Java', 'Dockerfile'],
    pulls: [],
    issues: [],
    commits: [
      {
        sha: 'aaaa111',
        html_url: 'https://github.com/atsoares/holidayApi/commit/aaaa111',
        commit: { message: 'Add Docker compose and Swagger UI docs', author: { name: 'Alex', date: '2023-03-10T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'bbbb222',
        html_url: 'https://github.com/atsoares/holidayApi/commit/bbbb222',
        commit: { message: 'Add HolidayControllerTest and HolidayClientTest', author: { name: 'Alex', date: '2023-03-08T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'cccc333',
        html_url: 'https://github.com/atsoares/holidayApi/commit/cccc333',
        commit: { message: 'Implement RestTemplate client and date filtering', author: { name: 'Alex', date: '2023-03-05T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'dddd444',
        html_url: 'https://github.com/atsoares/holidayApi/commit/dddd444',
        commit: { message: 'Initial Spring Boot 3 project setup', author: { name: 'Alex', date: '2023-03-01T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
    ],
    releases: [],
    contributors: [{ login: 'atsoares', html_url: 'https://github.com/atsoares', contributions: 21 }],
    limitations: [],
  };
}

describe('Universal Repository Archetype Classifier & Solo Service Deep-Dive', () => {
  it('parses pom.xml, detects Java 17 / Spring Boot, endpoints, and Senior-Engineer review findings', () => {
    const dataset = buildHolidayApiDataset();
    const stack = dataset.stackInspection!;

    expect(stack.runtimeVersion).toBe('Java 17');
    expect(stack.frameworks).toContain('Spring Boot 3.0.4');
    expect(stack.httpClients).toContain('Spring RestTemplate (blocking)');
    expect(stack.detectedEndpoints).toContain('GET /api/holiday');
    expect(stack.hasOpenApiDocs).toBe(true);

    const oppTitles = stack.findings.filter((f) => f.kind === 'opportunity').map((f) => f.titleEn);
    expect(oppTitles).toContain('No explicit HTTP client timeout detected');
    expect(oppTitles).toContain('No caching layer for external API responses');
    expect(oppTitles).toContain('Service-layer unit tests not found');
  });

  it('classifies solo Java API, passive fork, benchmark hub, and constrained system universally', () => {
    const solo = buildHolidayApiDataset();
    expect(classifyRepositoryArchetype(solo).id).toBe('solo_service');

    const passiveFork: RawGitHubDataset = {
      ...solo,
      repo: { ...solo.repo, fork: true, owner: { login: 'otheruser', html_url: 'https://github.com/otheruser' } },
    };
    expect(classifyRepositoryArchetype(passiveFork).id).toBe('passive_fork');

    const benchmarkHub: RawGitHubDataset = {
      ...solo,
      stackInspection: {
        ...solo.stackInspection!,
        treePaths: [
          'participantes/entry-a/docker-compose.yml',
          'participantes/entry-b/docker-compose.yml',
          'participantes/entry-c/docker-compose.yml',
          'participantes/entry-d/docker-compose.yml',
          'load-test/run-k6.js',
        ],
      },
    };
    expect(classifyRepositoryArchetype(benchmarkHub).id).toBe('benchmark_hub');

    const constrained: RawGitHubDataset = {
      ...solo,
      stackInspection: {
        ...solo.stackInspection!,
        docker: {
          ...solo.stackInspection!.docker,
          hasResourceLimits: true,
          composeServices: ['nginx', 'api1', 'api2', 'postgres'],
          hasReverseProxy: true,
        },
      },
    };
    expect(classifyRepositoryArchetype(constrained).id).toBe('constrained_system');
  });

  it('generates 4 rich discoveries for a 0-PR solo Java repository (instead of 1 empty chapter)', () => {
    const catalog = runEditorialDiscovery(buildHolidayApiDataset());
    expect(catalog.discoveries.length).toBeGreaterThanOrEqual(4);
    const titles = catalog.discoveries.map((d) => d.title);
    expect(titles.some((t) => t.includes('Layered Architecture, Stack & API Contract'))).toBe(true);
    expect(titles.some((t) => t.includes('Build Journey'))).toBe(true);
    expect(titles.some((t) => t.includes('Engineering Review: Strengths & Improvement Opportunities'))).toBe(true);
  });
});
