import { bilingual } from '../../src/lib/i18n';
import type {
  EvidenceReference,
  LocalizedText,
  ProjectReadinessKind,
  RealityCheckDomainCaution,
  RealityCheckExternalRequirement,
  RealityCheckProfile,
} from '../../src/types/storybook';
import type { RawGitHubDataset } from '../github/githubClient';
import {
  buildRepositoryKnowledgeModel,
  type RepositoryKnowledgeModel,
} from './codeIntelligence';
import { translateEditorialStringToPtBr } from './ptBrEditorial';

interface ExternalSignalRule {
  envPattern?: RegExp;
  pkgPattern?: RegExp;
  name: string;
  kind: RealityCheckExternalRequirement['kind'];
  isPaidLikely?: boolean;
}

const ENV_AND_PKG_SIGNAL_RULES: ExternalSignalRule[] = [
  { envPattern: /\bOPENAI_API_KEY\b/, pkgPattern: /^(openai|langchain-openai)$/i, name: 'OpenAI API', kind: 'api_key', isPaidLikely: true },
  { envPattern: /\bANTHROPIC_API_KEY\b/, pkgPattern: /^(@anthropic-ai\/sdk|anthropic)$/i, name: 'Anthropic API', kind: 'api_key', isPaidLikely: true },
  { envPattern: /\b(GEMINI_API_KEY|GOOGLE_AI_API_KEY|LLM_API_KEY)\b/, pkgPattern: /^(@google\/genai|google-generativeai)$/i, name: 'LLM / Gemini API', kind: 'api_key', isPaidLikely: true },
  { envPattern: /\b(ELEVENLABS_API_KEY|REPLICATE_API_TOKEN|RUNWAYML_API_KEY|HEYGEN_API_KEY|DID_API_KEY)\b/, pkgPattern: /^(elevenlabs|replicate)$/i, name: 'AI Media / Video / Voice API', kind: 'paid_service', isPaidLikely: true },
  { envPattern: /\b(TIKTOK_ACCESS_TOKEN|TIKTOK_CLIENT_KEY|TIKTOK_API_KEY)\b/, pkgPattern: /^tiktok/i, name: 'TikTok Developer Account / API', kind: 'oauth', isPaidLikely: false },
  { envPattern: /\b(INSTAGRAM_ACCESS_TOKEN|META_ACCESS_TOKEN|YOUTUBE_API_KEY|TWITTER_API_KEY)\b/, name: 'Social Platform API / OAuth', kind: 'oauth', isPaidLikely: false },
  { envPattern: /\b(STRIPE_SECRET_KEY|STRIPE_API_KEY)\b/, pkgPattern: /^stripe$/i, name: 'Stripe Billing Account', kind: 'paid_service', isPaidLikely: true },
  { envPattern: /\b(TWILIO_AUTH_TOKEN|SENDGRID_API_KEY|RESEND_API_KEY)\b/, pkgPattern: /^(twilio|@sendgrid\/mail|resend)$/i, name: 'Transactional Messaging / Email API', kind: 'paid_service', isPaidLikely: true },
  { envPattern: /\b(DATABASE_URL|POSTGRES_URL|PGHOST|MONGODB_URI|SUPABASE_URL)\b/, pkgPattern: /^(pg|postgres|prisma|@prisma\/client|drizzle-orm|mongoose|psycopg2|sqlalchemy|sqlite3|mysql2)$/i, name: 'External Database (PostgreSQL / MongoDB / Supabase)', kind: 'database', isPaidLikely: false },
  { envPattern: /\b(REDIS_URL|UPSTASH_REDIS_REST_URL)\b/, pkgPattern: /^(redis|ioredis|@upstash\/redis)$/i, name: 'Redis / Cache Service', kind: 'database', isPaidLikely: false },
  { envPattern: /\b(GITHUB_CLIENT_ID|GITHUB_TOKEN|GOOGLE_CLIENT_ID|AUTH0_DOMAIN|CLERK_SECRET_KEY)\b/, name: 'OAuth / Identity Provider Credentials', kind: 'oauth', isPaidLikely: false },
  { envPattern: /\b(AWS_ACCESS_KEY_ID|CLOUDFLARE_API_TOKEN|GCP_PROJECT|AZURE_CLIENT_ID)\b/, name: 'Cloud Provider Account (AWS / Cloudflare / GCP)', kind: 'cloud_account', isPaidLikely: true },
];

function cleanSummary(raw: string, max = 220): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).replace(/[,;:.-]+$/, '')}…`;
}

function classifyReadinessKind(
  dataset: RawGitHubDataset,
  km: RepositoryKnowledgeModel
): { kind: ProjectReadinessKind; explanation: LocalizedText } {
  const tree = dataset.stackInspection?.treePaths ?? [];
  const topNames = new Set((dataset.topLevelEntries ?? []).map((e) => e.name.toLowerCase()));
  const textBlob = `${dataset.repo.name} ${dataset.repo.description ?? ''} ${dataset.readmeExcerpt ?? ''} ${(dataset.repo.topics ?? []).join(' ')}`.toLowerCase();
  const scripts = dataset.manifestSummary?.scripts ?? [];
  const deps = dataset.manifestSummary?.dependencies ?? [];

  const hasWebUi =
    tree.some((p) => /(^|\/)(index\.html|src\/App\.(tsx|jsx|vue|svelte)|next\.config\.|vite\.config\.)/i.test(p)) ||
    deps.some((d) => /^(react|vue|svelte|next|nuxt|astro|angular|rails|turbo-rails)$/i.test(d)) ||
    topNames.has('frontend') ||
    topNames.has('app');
  const hasServer =
    km.exposedSurfaces.some((s) => s.kind === 'http_route') ||
    tree.some((p) => /(^|\/)(server|api|app)\/index\.(ts|js|py|go)$/i.test(p)) ||
    tree.some((p) => /^Dockerfile/i.test(p)) ||
    deps.some((d) => /^(hono|express|fastify|spring-boot-starter-web|rails|fastapi|flask|django)$/i.test(d));
  const hasCli =
    tree.some((p) => /(^|\/)(bin|cli|cmd)\//i.test(p)) ||
    /\b(cli|command-line|command line tool|terminal ui|rich)\b/.test(textBlob);
  const hasExecutableManifest = Boolean(dataset.manifestSummary);
  const hasDocsOnly =
    km.analyzedFileCount === 0 &&
    !hasExecutableManifest &&
    (!dataset.repo.language || dataset.repo.language === 'Markdown') &&
    /\b(awesome|curated list|specification|spec|handbook|roadmap)\b/.test(textBlob);
  const isStarter = /\b(starter|boilerplate|template|scaffold|create-)\b/.test(textBlob);
  const hasLibStructure =
    topNames.has('lib') ||
    topNames.has('packages') ||
    /\b(library|framework|sdk|middleware|package|plugin)\b/.test(textBlob);
  const hasTestsOrCi =
    km.analyzedTestCount > 0 ||
    tree.some((p) => /(^|\/)(\.github\/workflows|test|tests|__tests__)\//i.test(p)) ||
    scripts.includes('test');

  if (hasDocsOnly) {
    return {
      kind: 'documentation_or_spec',
      explanation: bilingual(
        'This repository is a documentation, curated guide, or open specification — not an executable application.',
        'Este repositório é documentação, guia curado ou especificação aberta — não uma aplicação executável pronta.'
      ),
    };
  }

  if (isStarter) {
    return {
      kind: 'template_or_starter',
      explanation: bilingual(
        'This is a starter template meant to be cloned and customized by developers, not an end-user product out of the box.',
        'Este é um template inicial pensado para ser clonado e customizado por desenvolvedores, não um produto pronto para usuário final.'
      ),
    };
  }

  if (hasWebUi && hasServer) {
    return {
      kind: 'ready_application',
      explanation: bilingual(
        'This repository ships both a user interface and backend runtime, making it a runnable application once configured locally or deployed.',
        'Este repositório entrega interface de usuário e backend, formando uma aplicação executável após configuração local ou deploy.'
      ),
    };
  }

  const hasBackendServiceSignal =
    hasServer &&
    (tree.some((p) => /^Dockerfile|docker-compose/i.test(p)) ||
      km.exposedSurfaces.some((s) => s.kind === 'http_route') ||
      deps.some((d) => /^(spring-boot-starter-web|fastapi|flask|django|hono|@nestjs\/core)$/i.test(d)));

  if (hasBackendServiceSignal && !hasWebUi && !hasLibStructure) {
    return {
      kind: 'ready_application',
      explanation: bilingual(
        'This repository ships a runnable backend API / web service (without a bundled frontend UI) ready to run locally or via container/cloud deployment.',
        'Este repositório entrega uma API / serviço backend executável (sem interface frontend embutida), pronto para rodar localmente ou via container/deploy em nuvem.'
      ),
    };
  }

  if (hasLibStructure && !hasWebUi) {
    return {
      kind: 'developer_library',
      explanation: bilingual(
        'This is a developer library/framework meant to be imported into code — not a ready-to-click end-user app.',
        'Esta é uma biblioteca/framework para desenvolvedores importarem em código — não um aplicativo pronto para clicar e usar.'
      ),
    };
  }

  if (hasCli && !hasWebUi) {
    return {
      kind: 'cli_tool',
      explanation: bilingual(
        'This is a command-line tool operated via terminal commands and configuration files rather than a graphical UI.',
        'Esta é uma ferramenta de linha de comando operada via terminal e arquivos de configuração, sem interface gráfica.'
      ),
    };
  }

  if (!hasTestsOrCi && dataset.releases.length === 0) {
    return {
      kind: 'experimental_script',
      explanation: bilingual(
        'This repository looks like a script or experimental automation project (no formal releases or automated test/CI signals detected). Expect manual setup and troubleshooting.',
        'Este repositório se comporta como script ou automação experimental (sem releases formais nem sinais de testes/CI detectados). Espere configuração manual e ajustes técnicos.'
      ),
    };
  }

  return {
    kind: hasWebUi ? 'ready_application' : 'developer_library',
    explanation: hasWebUi
      ? bilingual(
          'Runnable web application requiring standard local setup or hosting to operate.',
          'Aplicação web executável que exige configuração local padrão ou hospedagem para operar.'
        )
      : bilingual(
          'Reusable code package intended to be integrated into software projects by developers.',
          'Pacote de código reutilizável pensado para ser integrado em projetos de software por desenvolvedores.'
        ),
  };
}

/**
 * Deterministic Reality Check & Practical Literacy Engine (P1).
 * Evaluates what a repository actually does, whether it is a ready app vs library/script,
 * required skills, external accounts/API keys, cost signals, what is NOT automated,
 * and domain-specific risks — 100% deterministic, zero LLM calls, RAM-only.
 */
export function buildRealityCheckProfile(
  dataset: RawGitHubDataset,
  existingKm?: RepositoryKnowledgeModel
): RealityCheckProfile {
  const km = existingKm ?? buildRepositoryKnowledgeModel(dataset);
  const tree = dataset.stackInspection?.treePaths ?? [];
  const sampledSources = dataset.stackInspection?.sampledSources ?? {};
  const manifestDeps = dataset.manifestSummary?.dependencies ?? [];
  const lang = dataset.repo.language || 'JavaScript/TypeScript';

  // 1. What it actually does
  const rawPurpose =
    dataset.repo.description?.trim() ||
    dataset.readmeExcerpt?.split(/\r?\n/).find((l) => l.trim().length > 25)?.trim() ||
    `${dataset.repo.full_name} (${lang} repository)`;
  const whatItActuallyDoes = bilingual(
    cleanSummary(rawPurpose, 220),
    cleanSummary(translateEditorialStringToPtBr(rawPurpose), 230)
  );

  // 2. Readiness classification
  const { kind: readinessKind, explanation: readinessExplanation } = classifyReadinessKind(
    dataset,
    km
  );

  // 3. Required skills
  const requiredSkills: LocalizedText[] = [];
  if (readinessKind === 'documentation_or_spec') {
    requiredSkills.push(
      bilingual(
        'Reading technical Markdown documentation and basic GitHub navigation.',
        'Leitura de documentação técnica em Markdown e navegação básica no GitHub.'
      )
    );
  } else {
    requiredSkills.push(
      bilingual(
        `Working familiarity with ${lang}, Git, and running terminal commands locally.`,
        `Familiaridade prática com ${lang}, Git e execução de comandos no terminal.`
      )
    );
    if (readinessKind === 'developer_library') {
      requiredSkills.push(
        bilingual(
          'Ability to write application code that imports and configures this library.',
          'Capacidade de escrever código de aplicação que importa e configura esta biblioteca.'
        )
      );
    }
    if (tree.some((p) => /^Dockerfile|docker-compose/i.test(p))) {
      requiredSkills.push(
        bilingual(
          'Basic Docker / container execution knowledge if deploying with the included container files.',
          'Noções básicas de Docker / containers caso faça deploy com os arquivos de container inclusos.'
        )
      );
    }
  }

  // 4. External accounts, API keys, and services detected in code/manifests/README
  const externalRequirements: RealityCheckExternalRequirement[] = [];
  const seenReqNames = new Set<string>();
  const paidSignalsFound = new Set<string>();
  const mandatoryPaidSignals = new Set<string>();

  const readmeAndDesc = `${dataset.repo.description ?? ''}\n${dataset.readmeExcerpt ?? ''}`;
  const allSourceText = Object.values(sampledSources).join('\n');

  const isOptionalSignal = (rule: ExternalSignalRule): boolean => {
    if (rule.kind === 'api_key' && /(OpenAI|Anthropic|Gemini|LLM)/i.test(rule.name)) {
      return /\b(no mandatory llm|optional[\w\s-]{0,24}llm|without requiring[\w\s-]{0,24}llm|without[\w\s-]{0,20}api key|100%\s*deterministic|zero api key|sem api key obrigat)/i.test(
        readmeAndDesc
      );
    }
    if (rule.kind === 'database') {
      return /\b(in-memory|ram-only|fallback[\w\s-]{0,20}memory|optional[\w\s-]{0,20}(database|postgres|persistence)|without[\w\s-]{0,16}database)\b/i.test(
        `${readmeAndDesc}\n${allSourceText}`
      );
    }
    if (rule.kind === 'oauth' && /OAuth \/ Identity Provider/i.test(rule.name)) {
      return /\b(optional[\w\s-]{0,20}oauth|private repos|public repos[\w\s-]{0,20}without|without login|ram-only oauth)\b/i.test(
        readmeAndDesc
      );
    }
    return false;
  };

  const registerMatch = (rule: ExternalSignalRule, evidenceFile: string) => {
    const optional = isOptionalSignal(rule);
    if (!seenReqNames.has(rule.name)) {
      seenReqNames.add(rule.name);
      externalRequirements.push({
        name: rule.name,
        kind: rule.kind,
        evidenceFile,
        ...(optional ? { optional: true } : {}),
      });
    }
    if (rule.isPaidLikely) {
      paidSignalsFound.add(rule.name);
      if (!optional) mandatoryPaidSignals.add(rule.name);
    }
  };

  for (const dep of km.runtimeDependencies) {
    for (const rule of ENV_AND_PKG_SIGNAL_RULES) {
      if (rule.envPattern && rule.envPattern.test(dep.name)) {
        registerMatch(rule, dep.files[0] ?? 'source');
      }
    }
  }

  const ENV_READ_LINE_RX = /(?:process\.env\.|os\.environ|os\.getenv|import\.meta\.env|Deno\.env\.get|ENV\[)/;
  for (const [filePath, source] of Object.entries(sampledSources)) {
    const isEnvTemplate = /(^|\/)\.env(\.[a-z0-9_-]+)?$/i.test(filePath);
    const lines = source.split(/\r?\n/);
    for (const line of lines) {
      if (!isEnvTemplate && !ENV_READ_LINE_RX.test(line)) continue;
      for (const rule of ENV_AND_PKG_SIGNAL_RULES) {
        if (rule.envPattern && rule.envPattern.test(line)) {
          registerMatch(rule, filePath);
        }
      }
    }
  }

  for (const pkg of manifestDeps) {
    for (const rule of ENV_AND_PKG_SIGNAL_RULES) {
      if (rule.pkgPattern && rule.pkgPattern.test(pkg)) {
        registerMatch(rule, dataset.manifestSummary?.fileName ?? 'package.json');
      }
    }
  }

  for (const rule of ENV_AND_PKG_SIGNAL_RULES) {
    if (rule.envPattern && rule.envPattern.test(readmeAndDesc)) {
      registerMatch(rule, 'README.md');
    }
  }

  // 5. Cost signals
  const costSignals: LocalizedText[] = [];
  if (mandatoryPaidSignals.size > 0) {
    const paidList = Array.from(mandatoryPaidSignals).slice(0, 4).join(', ');
    costSignals.push(
      bilingual(
        `Usage-based external service costs likely apply: detected ${paidList}. Check each provider's pricing before running at scale.`,
        `Custos variáveis de serviços externos provavelmente se aplicam: detectado ${paidList}. Verifique os preços de cada provedor antes de rodar em escala.`
      )
    );
  } else if (paidSignalsFound.size > 0) {
    const optionalPaidList = Array.from(paidSignalsFound).slice(0, 4).join(', ');
    costSignals.push(
      bilingual(
        `Core execution runs at zero direct API cost. Optional paid integrations detected (${optionalPaidList}) only incur usage fees if you explicitly enable them.`,
        `A execução principal roda com custo zero de API. Integrações pagas opcionais detectadas (${optionalPaidList}) só geram cobrança caso você opte por ativá-las.`
      )
    );
  } else {
    costSignals.push(
      bilingual(
        'No mandatory paid third-party API keys detected in inspected files; core execution appears runnable locally at zero direct API cost.',
        'Nenhuma chave de API paga obrigatória foi detectada nos arquivos inspecionados; a execução principal aparenta rodar localmente sem custo direto de API.'
      )
    );
  }
  if (externalRequirements.some((r) => (r.kind === 'database' || r.kind === 'cloud_account') && !r.optional)) {
    costSignals.push(
      bilingual(
        'Hosting or managed database/cloud infrastructure costs apply if you deploy beyond localhost.',
        'Custos de hospedagem ou infraestrutura de banco/nuvem gerenciada se aplicam caso você faça deploy além do localhost.'
      )
    );
  }

  // 6 & 8. Limitations and what is NOT automated
  const limitationsAndNotAutomated: LocalizedText[] = [];
  const mandatoryExternalReqs = externalRequirements.filter((r) => !r.optional);
  if (mandatoryExternalReqs.length > 0) {
    limitationsAndNotAutomated.push(
      bilingual(
        'Account creation, billing setup, API key provisioning, and secret management are NOT automated — you must configure them manually.',
        'Criação de contas, faturamento, provisionamento de chaves de API e gestão de segredos NÃO são automatizados — exigem configuração manual.'
      )
    );
  } else if (externalRequirements.length > 0) {
    const optNames = externalRequirements.map((r) => r.name).slice(0, 3).join(', ');
    limitationsAndNotAutomated.push(
      bilingual(
        `Optional integrations (${optNames}) require manual API key/credential setup only if you choose to enable them beyond the default local mode.`,
        `Integrações opcionais (${optNames}) exigem configuração manual de chaves/credenciais apenas se você optar por ativá-las além do modo local padrão.`
      )
    );
  }
  if (readinessKind === 'developer_library' || readinessKind === 'experimental_script') {
    limitationsAndNotAutomated.push(
      bilingual(
        'No turnkey end-user UI or hosted dashboard is provided out of the box; integration, error monitoring, and operations remain your responsibility.',
        'Não há interface pronta para usuário final nem painel hospedado pronto; integração, monitoramento de erros e operação ficam sob sua responsabilidade.'
      )
    );
  }
  if (dataset.releases.length === 0) {
    limitationsAndNotAutomated.push(
      bilingual(
        'No formal GitHub Releases were published; stability guarantees and upgrade paths are not formally versioned.',
        'Nenhum Release formal no GitHub foi publicado; garantias de estabilidade e trilha de atualização não estão formalmente versionadas.'
      )
    );
  }
  if (km.analyzedTestCount === 0 && readinessKind !== 'documentation_or_spec') {
    limitationsAndNotAutomated.push(
      bilingual(
        'No automated test suites were verified in the sampled source files; regressions must be checked manually.',
        'Nenhuma suíte de testes automatizados foi verificada nos arquivos amostrados; regressões precisam ser checadas manualmente.'
      )
    );
  }

  // 7. Responsible Domain Cautions
  const risksAndDomainCautions: RealityCheckDomainCaution[] = [];
  const fullContext = `${dataset.repo.name} ${dataset.repo.description ?? ''} ${dataset.readmeExcerpt ?? ''} ${(dataset.repo.topics ?? []).join(' ')} ${Object.keys(sampledSources).join(' ')}`;

  if (/\b(tiktok|instagram|reels|youtube\s*shorts|social\s*media\s*automation|auto[- ]?post|bot|scraping|scraper)\b/i.test(fullContext)) {
    risksAndDomainCautions.push({
      severity: 'caution',
      domain: 'automation',
      message: bilingual(
        'Social/content automation risk: platform API changes, rate limits, or Terms of Service enforcement can throttle or suspend accounts. Editorial quality, fact-checking, and publishing compliance are NOT solved by automation alone.',
        'Risco de automação social/conteúdo: mudanças de API, limites de taxa ou políticas das plataformas podem restringir ou suspender contas. Qualidade editorial, checagem factual e conformidade NÃO são resolvidas apenas por automação.'
      ),
    });
  }

  if (/\b(medical|clinical|health|healthcare|doctor|patient|diagnosis|therapy|pharma|sa[úu]de|m[ée]dic[oa]?|cl[íi]nic[oa]?|diagn[óo]stico)\b/i.test(fullContext)) {
    risksAndDomainCautions.push({
      severity: 'caution',
      domain: 'health_medical',
      message: bilingual(
        'Medical/health content caution: generating a convincing text or video with AI is NOT clinical evidence or medical validation. Any health-related output requires qualified human clinical review before publication or decision-making.',
        'Alerta para conteúdo médico/saúde: gerar um texto ou vídeo convincente com IA NÃO constitui evidência científica nem validação clínica. Qualquer conteúdo de saúde exige revisão clínica humana qualificada antes da publicação.'
      ),
    });
  }

  if (/\b(trading|crypto|bitcoin|forex|stock\s*bot|investment|portfolio\s*bot|financial\s*advice)\b/i.test(fullContext)) {
    risksAndDomainCautions.push({
      severity: 'caution',
      domain: 'finance',
      message: bilingual(
        'Financial automation caution: automated strategies carry real capital loss risk and do not constitute regulated financial advice.',
        'Alerta de automação financeira: estratégias automatizadas carregam risco real de perda de capital e não constituem recomendação financeira regulada.'
      ),
    });
  }

  if (externalRequirements.some((r) => r.kind === 'oauth' || r.kind === 'api_key')) {
    risksAndDomainCautions.push({
      severity: 'info',
      domain: 'security_privacy',
      message: bilingual(
        'Credential hygiene: keep API keys and OAuth tokens in environment variables or a secret manager — never commit them into Git.',
        'Higiene de credenciais: mantenha chaves de API e tokens OAuth em variáveis de ambiente ou cofre de segredos — nunca faça commit no Git.'
      ),
    });
  }

  const evidence: EvidenceReference[] = [
    {
      id: `ev-rc-repo-${dataset.repo.name}`,
      kind: 'repository',
      label: `${dataset.repo.full_name}#readme`,
      url: `${dataset.repo.html_url}#readme`,
      classification: 'verified_fact',
    },
  ];
  if (dataset.manifestSummary) {
    evidence.push({
      id: `ev-rc-manifest-${dataset.manifestSummary.fileName}`,
      kind: 'repository',
      label: dataset.manifestSummary.fileName,
      url: dataset.manifestSummary.url,
      classification: 'verified_fact',
    });
  }

  return {
    whatItActuallyDoes,
    readinessKind,
    readinessExplanation,
    requiredSkills,
    externalRequirements,
    costSignals,
    limitationsAndNotAutomated,
    risksAndDomainCautions,
    evidence,
  };
}
