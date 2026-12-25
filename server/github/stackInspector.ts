/**
 * Universal Stack, Architecture & Deterministic Engineering Review Inspector.
 * Works across Java/Maven/Gradle, Node/TS, Python, Go, Rust, Ruby, and Docker
 * using 100% deterministic static signals grounded in real repository files.
 */

export interface DockerInspection {
  hasDockerfile: boolean;
  hasCompose: boolean;
  baseImage?: string;
  exposedPorts: string[];
  isMultiStage: boolean;
  hasNonRootUser: boolean;
  composeServices: string[];
  hasResourceLimits: boolean;
  resourceLimitSummary?: string;
  hasReverseProxy: boolean;
}

export interface SourceLayersSummary {
  controllers: string[];
  services: string[];
  clients: string[];
  models: string[];
  repositories: string[];
  exceptions: string[];
  configs: string[];
  tests: string[];
}

export interface EngineeringReviewFinding {
  kind: 'strength' | 'opportunity';
  area: 'resilience' | 'performance' | 'validation' | 'testing' | 'operations' | 'architecture';
  titleEn: string;
  titlePt: string;
  detailEn: string;
  detailPt: string;
  evidenceFile?: string;
}

export interface RepositoryStackInspection {
  /** All relative file paths discovered in the repository tree (capped). */
  treePaths: string[];
  /** Detected architectural layers from real source file paths. */
  layers: SourceLayersSummary;
  /** Real HTTP endpoints or Swagger URLs detected in code or README. */
  detectedEndpoints: string[];
  /** Detected external HTTP client / integration libraries or patterns. */
  httpClients: string[];
  /** Detected test frameworks or test files. */
  testFiles: string[];
  /** Java/Maven/Gradle or other runtime version if declared. */
  runtimeVersion?: string;
  /** Key framework(s) detected (e.g. Spring Boot, Express, Hono, FastAPI). */
  frameworks: string[];
  /** Docker & docker-compose topology analysis. */
  docker: DockerInspection;
  /** Whether Swagger / OpenAPI documentation was detected. */
  hasOpenApiDocs: boolean;
  /** Deterministic Senior-Engineer review findings grounded in inspected files. */
  findings: EngineeringReviewFinding[];
  /** List of source files actually inspected for static code signals. */
  inspectedFiles: string[];
  /** Ephemeral in-memory sampled source snippets (used only for local/public deep analysis, never persisted). */
  sampledSources?: Record<string, string>;
}

export interface ParsedPomXml {
  artifactId?: string;
  javaVersion?: string;
  springBootVersion?: string;
  dependencies: string[];
}

export function parsePomXml(raw: string): ParsedPomXml {
  const artifactId = raw.match(/<artifactId>([^<]+)<\/artifactId>/i)?.[1]?.trim();
  const javaVersion =
    raw.match(/<java\.version>([^<]+)<\/java\.version>/i)?.[1]?.trim() ??
    raw.match(/<maven\.compiler\.source>([^<]+)<\/maven\.compiler\.source>/i)?.[1]?.trim();

  const parentBlock = raw.match(/<parent>[\s\S]*?<\/parent>/i)?.[0] ?? '';
  const springBootVersion = /spring-boot-starter-parent/i.test(parentBlock)
    ? parentBlock.match(/<version>([^<]+)<\/version>/i)?.[1]?.trim()
    : undefined;

  const depsBlock = raw.match(/<dependencies>[\s\S]*?<\/dependencies>/i)?.[0] ?? raw;
  const depArtifacts = Array.from(
    depsBlock.matchAll(/<dependency>[\s\S]*?<artifactId>([^<]+)<\/artifactId>[\s\S]*?<\/dependency>/gi)
  )
    .map((m) => m[1]?.trim() ?? '')
    .filter(Boolean);

  const uniqueDeps = Array.from(new Set(depArtifacts)).slice(0, 18);
  return {
    artifactId,
    javaVersion,
    springBootVersion,
    dependencies: uniqueDeps,
  };
}

export function parseBuildGradle(raw: string): { javaVersion?: string; dependencies: string[] } {
  const javaVersion =
    raw.match(/sourceCompatibility\s*=\s*['"]?([0-9.]+)/i)?.[1] ??
    raw.match(/JavaLanguageVersion\.of\((\d+)\)/i)?.[1];
  const deps = Array.from(
    raw.matchAll(/(?:implementation|api|testImplementation|runtimeOnly)\s*\(?\s*['"]([^'"]+)['"]/g)
  )
    .map((m) => {
      const parts = (m[1] ?? '').split(':');
      return parts[1] || parts[0] || '';
    })
    .filter(Boolean);
  return {
    javaVersion,
    dependencies: Array.from(new Set(deps)).slice(0, 18),
  };
}

export function inspectDockerFiles(
  dockerfileRaw: string | null,
  composeRaw: string | null
): DockerInspection {
  const exposedPorts = new Set<string>();
  let baseImage: string | undefined;
  let isMultiStage = false;
  let hasNonRootUser = false;

  if (dockerfileRaw) {
    const fromMatches = Array.from(dockerfileRaw.matchAll(/^\s*FROM\s+([^\s]+)/gim));
    if (fromMatches.length > 0) {
      baseImage = fromMatches[0]?.[1];
    }
    isMultiStage = fromMatches.length >= 2;
    hasNonRootUser = /^\s*USER\s+(?!root\b)[a-zA-Z0-9._-]+/im.test(dockerfileRaw);
    for (const m of dockerfileRaw.matchAll(/^\s*EXPOSE\s+([0-9\s/a-z]+)/gim)) {
      const port = m[1]?.trim().split(/\s+/)[0];
      if (port) exposedPorts.add(port);
    }
  }

  const composeServices: string[] = [];
  let hasResourceLimits = false;
  let resourceLimitSummary: string | undefined;
  let hasReverseProxy = false;

  if (composeRaw) {
    const servicesSection = composeRaw.match(/services:\s*\n([\s\S]*?)(?:\n[a-z]+:|$)/i)?.[1] ?? '';
    for (const m of servicesSection.matchAll(/^  ([a-zA-Z0-9._-]+):\s*$/gm)) {
      if (m[1]) composeServices.push(m[1]);
    }
    for (const m of composeRaw.matchAll(/["']?(\d{2,5}):(\d{2,5})["']?/g)) {
      if (m[1]) exposedPorts.add(m[1]);
    }
    const cpus = Array.from(composeRaw.matchAll(/cpus:\s*["']?([0-9.]+)["']?/gi)).map((m) => m[1]);
    const mems = Array.from(composeRaw.matchAll(/memory:\s*["']?([0-9]+[a-zA-Z]+)["']?/gi)).map(
      (m) => m[1]
    );
    if (cpus.length > 0 || mems.length > 0) {
      hasResourceLimits = true;
      const parts: string[] = [];
      if (cpus.length > 0) parts.push(`CPUs: ${cpus.slice(0, 4).join(', ')}`);
      if (mems.length > 0) parts.push(`RAM: ${mems.slice(0, 4).join(', ')}`);
      resourceLimitSummary = parts.join(' · ');
    }
    hasReverseProxy = /(nginx|haproxy|envoy|traefik|caddy)/i.test(composeRaw);
  }

  return {
    hasDockerfile: Boolean(dockerfileRaw),
    hasCompose: Boolean(composeRaw),
    baseImage,
    exposedPorts: Array.from(exposedPorts).slice(0, 6),
    isMultiStage,
    hasNonRootUser,
    composeServices: composeServices.slice(0, 10),
    hasResourceLimits,
    resourceLimitSummary,
    hasReverseProxy,
  };
}

export function classifySourceLayers(treePaths: string[]): SourceLayersSummary {
  const layers: SourceLayersSummary = {
    controllers: [],
    services: [],
    clients: [],
    models: [],
    repositories: [],
    exceptions: [],
    configs: [],
    tests: [],
  };

  for (const p of treePaths) {
    const lower = p.toLowerCase();
    const base = p.split('/').pop() ?? p;
    const isUnderSrcMain = lower.includes('src/main/');
    const isTestFile =
      (!isUnderSrcMain && (lower.includes('src/test/') || lower.includes('/tests/') || lower.includes('__tests__'))) ||
      /\.(test|spec)\.[a-z]+$/i.test(base) ||
      /tests?\.(java|kt|py|go|rb|cs)$/i.test(base);

    if (isTestFile) {
      layers.tests.push(p);
      continue;
    }
    if (!/\.(java|kt|ts|tsx|js|jsx|py|go|rs|rb|cs|php)$/i.test(base)) continue;

    if (/(controller|router|route|handler|endpoint|cli|command|main)/i.test(base)) {
      layers.controllers.push(p);
    } else if (/(service|usecase|interactor|manager|agent|engine|synth|generator|parser|analyzer)/i.test(base)) {
      layers.services.push(p);
    } else if (/(client|gateway|adapter|proxy|fetcher|filter|http|capture|har|browser|scraper)/i.test(base)) {
      layers.clients.push(p);
    } else if (/(repository|repo|dao|store|db)/i.test(base)) {
      layers.repositories.push(p);
    } else if (/(exception|error|advice)/i.test(base)) {
      layers.exceptions.push(p);
    } else if (/(config|configuration|properties|settings)/i.test(base)) {
      layers.configs.push(p);
    } else if (/(model|dto|entity|domain|schema|response|request)/i.test(base)) {
      layers.models.push(p);
    }
  }

  return layers;
}

export function buildStackInspection(params: {
  treePaths: string[];
  readme: string | null;
  manifestDependencies: string[];
  pomInfo?: ParsedPomXml | null;
  gradleJavaVersion?: string;
  dockerfileRaw: string | null;
  composeRaw: string | null;
  sourceSnippets: Record<string, string>;
}): RepositoryStackInspection {
  const {
    treePaths,
    readme,
    manifestDependencies,
    pomInfo,
    gradleJavaVersion,
    dockerfileRaw,
    composeRaw,
    sourceSnippets,
  } = params;

  const layers = classifySourceLayers(treePaths);
  const docker = inspectDockerFiles(dockerfileRaw, composeRaw);
  const combinedCode = Object.values(sourceSnippets).join('\n');
  const combinedDeps = manifestDependencies.join(' ').toLowerCase();
  const inspectedFiles = Object.keys(sourceSnippets);

  // Detect frameworks (exact token matches so e.g. 'reactor-core' never triggers 'React')
  const depSet = new Set(manifestDependencies.map((d) => d.toLowerCase()));
  const hasDep = (token: string) =>
    depSet.has(token) || manifestDependencies.some((d) => new RegExp(`(^|[-_/:])${token}($|[-_/:])`, 'i').test(d));

  const frameworks = new Set<string>();
  if (pomInfo?.springBootVersion || combinedDeps.includes('spring-boot')) {
    frameworks.add(
      pomInfo?.springBootVersion ? `Spring Boot ${pomInfo.springBootVersion}` : 'Spring Boot'
    );
  }
  if (hasDep('hono')) frameworks.add('Hono');
  if (hasDep('express')) frameworks.add('Express');
  if (hasDep('fastify')) frameworks.add('Fastify');
  if (hasDep('nestjs') || combinedDeps.includes('@nestjs')) frameworks.add('NestJS');
  if (hasDep('fastapi')) frameworks.add('FastAPI');
  if (hasDep('django')) frameworks.add('Django');
  if (hasDep('playwright')) frameworks.add('Playwright');
  if (hasDep('mitmproxy')) frameworks.add('mitmproxy');
  if (hasDep('typer')) frameworks.add('Typer CLI');
  if (hasDep('click')) frameworks.add('Click CLI');
  if (hasDep('rich')) frameworks.add('Rich Terminal UI');
  if (hasDep('pydantic')) frameworks.add('Pydantic');
  if (hasDep('anthropic')) frameworks.add('Anthropic SDK');
  if (hasDep('openai')) frameworks.add('OpenAI SDK');
  if (hasDep('mcp') || combinedDeps.includes('fastmcp')) frameworks.add('MCP');
  if (hasDep('rails')) frameworks.add('Ruby on Rails');
  if (hasDep('actix-web')) frameworks.add('Actix Web');
  if (hasDep('axum')) frameworks.add('Axum');
  if (hasDep('gin')) frameworks.add('Gin');
  if (depSet.has('react') || depSet.has('react-dom')) frameworks.add('React');
  if (depSet.has('three')) frameworks.add('Three.js');

  // Detect HTTP clients
  const httpClients = new Set<string>();
  if (/\bRestTemplate\b/.test(combinedCode)) httpClients.add('Spring RestTemplate (blocking)');
  if (/\bWebClient\b/.test(combinedCode) || combinedDeps.includes('webflux')) {
    httpClients.add('Spring WebClient (reactive)');
  }
  if (/\bFeignClient\b|openfeign/i.test(combinedCode + ' ' + combinedDeps)) {
    httpClients.add('OpenFeign');
  }
  if (/\bHttpClient\b/.test(combinedCode)) httpClients.add('Java HttpClient');
  if (/\baxios\b/i.test(combinedDeps + ' ' + combinedCode)) httpClients.add('Axios');
  if (/\bfetch\s*\(/.test(combinedCode)) httpClients.add('Fetch API');
  if (/\bhttpx\b/i.test(combinedDeps + ' ' + combinedCode)) httpClients.add('httpx (Python)');
  if (/\brequests\b/i.test(combinedDeps + ' ' + combinedCode)) httpClients.add('requests (Python)');
  if (/\baiohttp\b/i.test(combinedDeps + ' ' + combinedCode)) httpClients.add('aiohttp (Python async)');
  if (/\bcurl_cffi\b/i.test(combinedDeps + ' ' + combinedCode)) httpClients.add('curl_cffi');

  // Detect Swagger / OpenAPI
  const hasOpenApiDocs =
    /swagger|openapi|springdoc/i.test(combinedDeps + ' ' + (readme ?? '') + ' ' + combinedCode);

  // Detect HTTP endpoints from code + README
  const endpoints = new Set<string>();
  for (const m of combinedCode.matchAll(
    /@(Get|Post|Put|Delete|Patch)Mapping\s*\(\s*(?:value\s*=\s*)?["']([^"']*)["']/g
  )) {
    endpoints.add(`${(m[1] ?? 'GET').toUpperCase()} ${m[2] || '/'}`);
  }
  const classPrefix = combinedCode.match(/@RequestMapping\s*\(\s*(?:value\s*=\s*)?["']([^"']+)["']/)?.[1];
  if (classPrefix && endpoints.size > 0) {
    const prefixed = Array.from(endpoints).map((ep) => {
      const [method, route] = ep.split(' ');
      if (route?.startsWith(classPrefix)) return ep;
      const joined = `${classPrefix.replace(/\/$/, '')}/${(route ?? '').replace(/^\//, '')}`.replace(/\/$/, '');
      return `${method} ${joined}`;
    });
    endpoints.clear();
    prefixed.forEach((e) => endpoints.add(e));
  }
  for (const m of combinedCode.matchAll(/\.(get|post|put|delete|patch)\s*\(\s*['"](\/[^'"]+)['"]/gi)) {
    endpoints.add(`${(m[1] ?? 'GET').toUpperCase()} ${m[2]}`);
  }
  if (readme) {
    for (const m of readme.matchAll(/https?:\/\/localhost:\d+(\/[^\s)"']+)/gi)) {
      if (m[1] && !/swagger/i.test(m[1])) endpoints.add(`GET ${m[1]}`);
    }
  }

  // Deterministic Senior-Engineer Review Findings (100% evidence-backed!)
  const findings: EngineeringReviewFinding[] = [];

  if (layers.controllers.length > 0 && (layers.services.length > 0 || layers.clients.length > 0)) {
    findings.push({
      kind: 'strength',
      area: 'architecture',
      titleEn: 'Clear layered separation of concerns',
      titlePt: 'Separação clara de responsabilidades em camadas',
      detailEn: `Separates HTTP entrypoints (${layers.controllers.map((p) => p.split('/').pop()).slice(0, 2).join(', ')}) from integration/business logic (${[...layers.services, ...layers.clients].map((p) => p.split('/').pop()).slice(0, 3).join(', ')}).`,
      detailPt: `Separa a camada HTTP (${layers.controllers.map((p) => p.split('/').pop()).slice(0, 2).join(', ')}) da lógica de negócio e integração (${[...layers.services, ...layers.clients].map((p) => p.split('/').pop()).slice(0, 3).join(', ')}).`,
      evidenceFile: layers.controllers[0],
    });
  }

  if (hasOpenApiDocs) {
    findings.push({
      kind: 'strength',
      area: 'architecture',
      titleEn: 'Interactive API documentation (Swagger / OpenAPI)',
      titlePt: 'Documentação interativa da API (Swagger / OpenAPI)',
      detailEn: 'Includes OpenAPI/Swagger documentation, making endpoints immediately discoverable and testable.',
      detailPt: 'Inclui documentação Swagger/OpenAPI, facilitando a descoberta e teste imediato dos endpoints.',
    });
  }

  if (frameworks.has('Pydantic')) {
    findings.push({
      kind: 'strength',
      area: 'validation',
      titleEn: 'Typed runtime schema validation (Pydantic)',
      titlePt: 'Validação tipada de schemas em runtime (Pydantic)',
      detailEn: 'Uses Pydantic models to validate structured inputs, outputs, and configuration boundaries deterministically.',
      detailPt: 'Utiliza modelos Pydantic para validar entradas, saídas e configurações estruturadas de forma determinística.',
    });
  }

  if (frameworks.has('Playwright') || frameworks.has('mitmproxy')) {
    findings.push({
      kind: 'strength',
      area: 'architecture',
      titleEn: 'Automated browser & network traffic capture pipeline',
      titlePt: 'Pipeline automatizado de captura de browser e tráfego de rede',
      detailEn: `Combines ${[frameworks.has('Playwright') ? 'Playwright' : null, frameworks.has('mitmproxy') ? 'mitmproxy' : null].filter(Boolean).join(' + ')} to observe real HTTP traffic and synthesize structured API artifacts.`,
      detailPt: `Combina ${[frameworks.has('Playwright') ? 'Playwright' : null, frameworks.has('mitmproxy') ? 'mitmproxy' : null].filter(Boolean).join(' + ')} para observar tráfego HTTP real e sintetizar artefatos estruturados de API.`,
      evidenceFile: layers.clients[0] ?? inspectedFiles[0],
    });
  }

  if (docker.hasDockerfile || docker.hasCompose) {
    findings.push({
      kind: 'strength',
      area: 'operations',
      titleEn: 'Reproducible local execution with Docker',
      titlePt: 'Execução local reproduzível com Docker',
      detailEn: `Provides ${[docker.hasDockerfile ? 'Dockerfile' : null, docker.hasCompose ? 'docker-compose.yml' : null].filter(Boolean).join(' + ')}${docker.exposedPorts.length ? ` exposing port ${docker.exposedPorts.join(', ')}` : ''}.`,
      detailPt: `Fornece ${[docker.hasDockerfile ? 'Dockerfile' : null, docker.hasCompose ? 'docker-compose.yml' : null].filter(Boolean).join(' + ')}${docker.exposedPorts.length ? ` expondo a porta ${docker.exposedPorts.join(', ')}` : ''}.`,
      evidenceFile: docker.hasCompose ? 'docker-compose.yml' : 'Dockerfile',
    });
  }

  // Improvement Opportunities (actionable Senior-Engineer review signals)
  if (httpClients.size > 0) {
    const hasTimeout = /(connectTimeout|readTimeout|setConnectTimeout|setReadTimeout|AbortSignal\.timeout|timeout\s*:)/i.test(
      combinedCode
    );
    if (!hasTimeout) {
      findings.push({
        kind: 'opportunity',
        area: 'resilience',
        titleEn: 'No explicit HTTP client timeout detected',
        titlePt: 'Nenhum timeout explícito detectado no client HTTP',
        detailEn: `Uses ${Array.from(httpClients).join(', ')} without an explicit connect/read timeout in inspected files — a slow upstream API can exhaust worker threads.`,
        detailPt: `Usa ${Array.from(httpClients).join(', ')} sem timeout explícito de conexão/leitura nos arquivos inspecionados — uma API externa lenta pode esgotar threads do servidor.`,
        evidenceFile: layers.clients[0] ?? inspectedFiles[0],
      });
    }

    const hasCaching = /(@Cacheable|@EnableCaching|CacheManager|redis|caffeine|lru-cache)/i.test(
      combinedCode + ' ' + combinedDeps
    );
    if (!hasCaching) {
      findings.push({
        kind: 'opportunity',
        area: 'performance',
        titleEn: 'No caching layer for external API responses',
        titlePt: 'Sem camada de cache para respostas da API externa',
        detailEn: 'Repeated queries for the same parameters hit the external API every time; adding TTL caching (e.g. Caffeine/Redis/@Cacheable) cuts latency and protects against upstream rate limits.',
        detailPt: 'Consultas repetidas com os mesmos parâmetros chamam a API externa toda vez; adicionar cache com TTL (ex.: Caffeine/Redis/@Cacheable) reduz latência e evita rate limit.',
        evidenceFile: layers.clients[0] ?? layers.services[0],
      });
    }

    const usesBlockingRestTemplate = httpClients.has('Spring RestTemplate (blocking)');
    const usesParallel = /(CompletableFuture|parallelStream|WebClient\.zip|Mono\.zip|Promise\.all)/i.test(
      combinedCode
    );
    if (usesBlockingRestTemplate && !usesParallel) {
      findings.push({
        kind: 'opportunity',
        area: 'performance',
        titleEn: 'Sequential blocking HTTP calls (parallelism opportunity)',
        titlePt: 'Chamadas HTTP bloqueantes sequenciais (oportunidade de paralelismo)',
        detailEn: 'Uses blocking RestTemplate without CompletableFuture/WebClient parallel composition; concurrent upstream fetches can halve tail latency when querying multiple external resources.',
        detailPt: 'Usa RestTemplate bloqueante sem composição paralela (CompletableFuture/WebClient); paralelizar chamadas independentes pode reduzir pela metade a latência total.',
        evidenceFile: layers.clients[0] ?? layers.services[0],
      });
    }
  }

  if (layers.controllers.length > 0 && layers.exceptions.length === 0) {
    const hasGlobalAdvice = /@(Rest)?ControllerAdvice|@ExceptionHandler/i.test(combinedCode);
    if (!hasGlobalAdvice) {
      findings.push({
        kind: 'opportunity',
        area: 'validation',
        titleEn: 'No centralized API error handler detected',
        titlePt: 'Nenhum tratador global de exceções da API detectado',
        detailEn: 'No dedicated exception/advice layer was observed; centralizing 4xx/5xx error responses (e.g. @RestControllerAdvice + ProblemDetail) prevents leaking stack traces and standardizes client errors.',
        detailPt: 'Não foi encontrada camada dedicada de erro/advice; centralizar respostas 4xx/5xx (ex.: @RestControllerAdvice) evita vazamento de stack traces e padroniza erros.',
        evidenceFile: layers.controllers[0],
      });
    }
  }

  if (layers.services.length > 0 && layers.tests.length > 0) {
    const hasServiceTest = layers.tests.some((t) => /service/i.test(t));
    if (!hasServiceTest) {
      findings.push({
        kind: 'opportunity',
        area: 'testing',
        titleEn: 'Service-layer unit tests not found',
        titlePt: 'Testes unitários isolados para a camada Service não encontrados',
        detailEn: `Found ${layers.tests.length} test file(s) (${layers.tests.map((t) => t.split('/').pop()).slice(0, 3).join(', ')}), but no dedicated *ServiceTest covering core business rules and edge cases (e.g. invalid dates, upstream timeouts).`,
        detailPt: `Encontrados ${layers.tests.length} arquivo(s) de teste (${layers.tests.map((t) => t.split('/').pop()).slice(0, 3).join(', ')}), mas nenhum *ServiceTest dedicado cobrindo regras de negócio e casos de borda (datas inválidas, timeout externo).`,
        evidenceFile: layers.services[0],
      });
    }
  } else if (layers.tests.length === 0 && (layers.controllers.length > 0 || layers.services.length > 0)) {
    findings.push({
      kind: 'opportunity',
      area: 'testing',
      titleEn: 'No automated test suite detected',
      titlePt: 'Nenhuma suíte de testes automatizados detectada',
      detailEn: 'Adding unit and contract tests for endpoints and error paths significantly increases confidence during refactoring.',
      detailPt: 'Adicionar testes unitários e de contrato para endpoints e cenários de erro aumenta drasticamente a segurança em refatorações.',
    });
  }

  if (docker.hasDockerfile && (!docker.isMultiStage || !docker.hasNonRootUser)) {
    findings.push({
      kind: 'opportunity',
      area: 'operations',
      titleEn: 'Dockerfile production hardening opportunity',
      titlePt: 'Oportunidade de endurecimento do Dockerfile para produção',
      detailEn: `Dockerfile uses ${docker.baseImage ?? 'single-stage build'} without ${!docker.isMultiStage ? 'multi-stage build' : ''}${!docker.isMultiStage && !docker.hasNonRootUser ? ' or ' : ''}${!docker.hasNonRootUser ? 'a non-root USER' : ''}.`,
      detailPt: `O Dockerfile usa ${docker.baseImage ?? 'build em estágio único'} sem ${!docker.isMultiStage ? 'multi-stage build' : ''}${!docker.isMultiStage && !docker.hasNonRootUser ? ' nem ' : ''}${!docker.hasNonRootUser ? 'usuário não-root (USER)' : ''}.`,
      evidenceFile: 'Dockerfile',
    });
  }

  return {
    treePaths: treePaths.slice(0, 120),
    layers,
    detectedEndpoints: Array.from(endpoints).slice(0, 8),
    httpClients: Array.from(httpClients),
    testFiles: layers.tests.slice(0, 10),
    runtimeVersion: pomInfo?.javaVersion
      ? `Java ${pomInfo.javaVersion}`
      : gradleJavaVersion
        ? `Java ${gradleJavaVersion}`
        : undefined,
    frameworks: Array.from(frameworks),
    docker,
    hasOpenApiDocs,
    findings,
    inspectedFiles,
    sampledSources: Object.fromEntries(
      Object.entries(sourceSnippets)
        .slice(0, 24)
        .map(([k, v]) => [k, v.slice(0, 45_000)])
    ),
  };
}
