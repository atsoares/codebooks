/**
 * Universal 3-Level Static & Behavioral Code Intelligence Engine (Camada 02 & 04).
 *
 * Operates 100% deterministically in RAM on dynamically sampled source files & architecture docs
 * (zero hardcoded repository paths, zero disk writes for private repos).
 *
 * Three explicit epistemic levels:
 *   1. Structural  (`verified_structural`): modules, exports, interfaces/classes, imports, paired tests.
 *   2. Behavioral  (`verified_call_flow`): ordered call-sites, argument/return flow, async awaits,
 *      and conditional guards inside exported orchestrator/entrypoint functions via TypeScript AST.
 *   3. Architectural (`documented_architecture` / `evidence_interpretation`): subsystem responsibilities,
 *      dependency-to-module mapping, documented invariants, and explicit runtime limitations.
 */
import ts from 'typescript';
import type { RawGitHubDataset, RepoDocExcerpt } from '../github/githubClient';

export interface ExportedSymbolInfo {
  name: string;
  kind: 'function' | 'class' | 'interface' | 'type' | 'const';
  isAsync?: boolean;
  params?: string[];
  paramTypes?: string[];
  returnType?: string;
  docSummary?: string;
  startLine?: number;
  endLine?: number;
}

export interface ExposedSurface {
  kind: 'http_route' | 'mcp_tool';
  method?: string;
  nameOrPath: string;
  filePath: string;
  invokedSymbols: string[];
  startLine?: number;
  endLine?: number;
}

export interface ValidationSchemaInfo {
  name: string;
  filePath: string;
  fields: string[];
}

export interface TestGuarantee {
  testFile: string;
  suite?: string;
  assertions: string[];
}

export interface ConcreteRuntimeDependency {
  name: string;
  kind: 'env_var' | 'worker_binding';
  files: string[];
}

export interface ModuleImportInfo {
  specifier: string;
  resolvedPath?: string;
  importedNames: string[];
  isExternal: boolean;
}

export interface CallFlowStep {
  callee: string;
  targetModule?: string;
  assignedTo?: string;
  argSummary?: string;
  isAsync: boolean;
  conditionalGuard?: string;
}

export interface VerifiedCallFlow {
  orchestratorFile: string;
  orchestratorFunction: string;
  params: string[];
  isAsync: boolean;
  steps: CallFlowStep[];
  conditionalGuards: string[];
  confidence: 'verified_call_flow';
  startLine?: number;
  endLine?: number;
}

export interface AnalyzedSourceModule {
  filePath: string;
  subsystem: string;
  language: string;
  moduleDocSummary?: string;
  exports: ExportedSymbolInfo[];
  imports: ModuleImportInfo[];
  externalPackages: string[];
  pairedTestFiles: string[];
  callFlows: VerifiedCallFlow[];
  hasDynamicRuntimeSignals: string[];
}

export interface ArchitectureDocSection {
  docPath: string;
  docUrl: string;
  heading: string;
  summary: string;
}

export interface MechanismDossier {
  id: string;
  kind: 'orchestration_pipeline' | 'subsystem_mechanism' | 'documented_architecture';
  titleEn: string;
  titlePt: string;
  subsystem?: string;
  summaryEn: string;
  summaryPt: string;
  /** Concrete files & exported symbols proving this mechanism. */
  files: string[];
  keySymbols: string[];
  externalDeps: string[];
  pairedTests: string[];
  /** Ordered verified call flow steps (if behavioral AST analysis confirmed an execution sequence). */
  verifiedFlowSteps: string[];
  /** Explicit human-readable explanation of how components interact. */
  mechanismDetailsEn: string[];
  mechanismDetailsPt: string[];
  confidence: 'verified_call_flow' | 'verified_structural' | 'documented_architecture';
  runtimeLimitations: string[];
}

export interface RepositoryKnowledgeModel {
  analyzedFileCount: number;
  analyzedTestCount: number;
  modules: AnalyzedSourceModule[];
  callFlows: VerifiedCallFlow[];
  exposedSurfaces: ExposedSurface[];
  validationSchemas: ValidationSchemaInfo[];
  testGuarantees: TestGuarantee[];
  runtimeDependencies: ConcreteRuntimeDependency[];
  docSections: ArchitectureDocSection[];
  mechanisms: MechanismDossier[];
  dependencyToSubsystems: Record<string, string[]>;
  globalRuntimeLimitations: string[];
}

function getSubsystemKey(filePath: string): string {
  const parts = filePath.split('/');
  if (parts.length >= 3 && /^(server|src|packages|apps|lib|internal|cmd|workers)$/i.test(parts[0])) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts.length >= 2 ? parts[0] : '.';
}

function resolveRelativeImport(fromFile: string, specifier: string, treeSet: Set<string>): string | undefined {
  if (!specifier.startsWith('.')) return undefined;
  const fromParts = fromFile.split('/').slice(0, -1);
  for (const seg of specifier.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') fromParts.pop();
    else fromParts.push(seg);
  }
  const base = fromParts.join('/');
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
    `${base}/index.js`,
  ];
  return candidates.find((c) => treeSet.has(c)) ?? `${base}.ts`;
}

function cleanDocComment(raw: string): string {
  const cleaned = raw
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\*\s?/, '').trim())
    .filter((line) => line.length > 0 && !line.startsWith('@'))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 220 ? `${cleaned.slice(0, 217).replace(/\s+\S*$/, '')}…` : cleaned;
}

function extractLeadingDocstring(source: string): string | undefined {
  const jsdocMatch = source.match(/^\s*(\/\*\*[\s\S]*?\*\/)/);
  if (jsdocMatch) {
    const cleaned = cleanDocComment(jsdocMatch[1]);
    if (cleaned.length >= 20) return cleaned;
  }
  const pyDocMatch = source.match(/^\s*(?:"""([\s\S]*?)"""|'''([\s\S]*?)''')/);
  if (pyDocMatch) {
    const cleaned = (pyDocMatch[1] ?? pyDocMatch[2] ?? '').replace(/\s+/g, ' ').trim();
    if (cleaned.length >= 20) return cleaned.slice(0, 220);
  }
  return undefined;
}

function findPairedTestFiles(filePath: string, treePaths: string[]): string[] {
  const base = (filePath.split('/').pop() ?? '').replace(/\.[a-z]+$/i, '');
  if (!base || base.length < 3) return [];
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`(^|/)(${escaped}\\.(test|spec)\\.|${escaped}_test\\.|test_${escaped}\\.|${escaped}Tests?\\.)`, 'i');
  return treePaths.filter((p) => p !== filePath && rx.test(p)).slice(0, 3);
}

function detectDynamicRuntimeSignals(source: string): string[] {
  const signals: string[] = [];
  if (/process\.env\.|import\.meta\.env|os\.environ|os\.Getenv/i.test(source)) {
    signals.push('Environment-dependent runtime configuration');
  }
  if (/\bfetch\s*\(|axios|httpx|http\.Client|RestTemplate/i.test(source)) {
    signals.push('External HTTP/API network I/O');
  }
  if (/\bimport\s*\(|require\s*\(\s*[^'"]/i.test(source)) {
    signals.push('Dynamic module/plugin loading');
  }
  return signals;
}

function analyzeTypeScriptFile(
  filePath: string,
  source: string,
  treePaths: string[],
  treeSet: Set<string>
): AnalyzedSourceModule {
  const scriptKind = filePath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : filePath.endsWith('.jsx')
      ? ts.ScriptKind.JSX
      : filePath.endsWith('.js') || filePath.endsWith('.mjs')
        ? ts.ScriptKind.JS
        : ts.ScriptKind.TS;

  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, scriptKind);
  const exportsList: ExportedSymbolInfo[] = [];
  const importsList: ModuleImportInfo[] = [];
  const importedSymbolToModule = new Map<string, string>();
  const externalPackages = new Set<string>();
  const callFlows: VerifiedCallFlow[] = [];

  const getNodeDoc = (node: ts.Node): string | undefined => {
    const ranges = ts.getLeadingCommentRanges(source, node.getFullStart());
    if (!ranges || ranges.length === 0) return undefined;
    const last = ranges[ranges.length - 1];
    const comment = source.slice(last.pos, last.end);
    if (!comment.startsWith('/**')) return undefined;
    const cleaned = cleanDocComment(comment);
    return cleaned.length >= 15 ? cleaned : undefined;
  };

  const hasExportModifier = (node: ts.Node): boolean =>
    ts.canHaveModifiers(node) &&
    Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));

  const hasAsyncModifier = (node: ts.Node): boolean =>
    ts.canHaveModifiers(node) &&
    Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword));

  const getLineRange = (node: ts.Node): { startLine: number; endLine: number } => {
    const start = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const end = sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
    return { startLine: start, endLine: Math.max(start, end) };
  };

  // Pass 1: Collect imports & exports
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text;
      const isExternal = !spec.startsWith('.');
      const resolvedPath = isExternal ? undefined : resolveRelativeImport(filePath, spec, treeSet);
      const importedNames: string[] = [];

      if (stmt.importClause?.name) {
        importedNames.push(stmt.importClause.name.text);
      }
      if (stmt.importClause?.namedBindings) {
        if (ts.isNamedImports(stmt.importClause.namedBindings)) {
          for (const el of stmt.importClause.namedBindings.elements) {
            importedNames.push(el.name.text);
          }
        } else if (ts.isNamespaceImport(stmt.importClause.namedBindings)) {
          importedNames.push(stmt.importClause.namedBindings.name.text);
        }
      }

      if (isExternal) {
        if (!spec.startsWith('node:')) {
          const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
          externalPackages.add(pkg);
        }
      } else if (resolvedPath) {
        for (const name of importedNames) {
          importedSymbolToModule.set(name, resolvedPath);
        }
      }

      importsList.push({ specifier: spec, resolvedPath, importedNames, isExternal });
    } else if (ts.isFunctionDeclaration(stmt) && stmt.name && hasExportModifier(stmt)) {
      exportsList.push({
        name: stmt.name.text,
        kind: 'function',
        isAsync: hasAsyncModifier(stmt),
        params: stmt.parameters.map((p) => p.name.getText(sf)).slice(0, 4),
        paramTypes: stmt.parameters
          .map((p) => (p.type ? p.type.getText(sf).slice(0, 48) : 'unknown'))
          .slice(0, 4),
        returnType: stmt.type ? stmt.type.getText(sf).slice(0, 60) : undefined,
        docSummary: getNodeDoc(stmt),
        ...getLineRange(stmt),
      });
    } else if (ts.isClassDeclaration(stmt) && stmt.name && hasExportModifier(stmt)) {
      exportsList.push({
        name: stmt.name.text,
        kind: 'class',
        docSummary: getNodeDoc(stmt),
        ...getLineRange(stmt),
      });
    } else if (ts.isInterfaceDeclaration(stmt) && hasExportModifier(stmt)) {
      exportsList.push({
        name: stmt.name.text,
        kind: 'interface',
        docSummary: getNodeDoc(stmt),
        ...getLineRange(stmt),
      });
    } else if (ts.isTypeAliasDeclaration(stmt) && hasExportModifier(stmt)) {
      exportsList.push({
        name: stmt.name.text,
        kind: 'type',
        docSummary: getNodeDoc(stmt),
        ...getLineRange(stmt),
      });
    } else if (ts.isVariableStatement(stmt) && hasExportModifier(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          const isFn = Boolean(
            decl.initializer &&
              (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
          );
          exportsList.push({
            name: decl.name.text,
            kind: isFn ? 'function' : 'const',
            docSummary: getNodeDoc(stmt),
            ...getLineRange(stmt),
          });
        }
      }
    }
  }

  // Pass 2: Behavioral AST call-site extraction inside exported functions, helper functions,
  // and `export default { fetch(...) { ... } }` (e.g., Cloudflare Workers / MCP entrypoints).
  const collectCallFlow = (
    fnName: string,
    body: ts.Node,
    params: string[],
    isAsync: boolean
  ) => {
    const steps: CallFlowStep[] = [];
    const seenCallees = new Set<string>();
    const conditionalGuards: string[] = [];

    const visit = (node: ts.Node, activeGuard?: string) => {
      if (ts.isIfStatement(node)) {
        const condText = node.expression.getText(sf).replace(/\s+/g, ' ').slice(0, 60);
        if (conditionalGuards.length < 4 && !conditionalGuards.includes(condText)) {
          conditionalGuards.push(condText);
        }
        visit(node.thenStatement, condText);
        if (node.elseStatement) visit(node.elseStatement, `!(${condText})`);
        return;
      }

      if (ts.isVariableDeclaration(node) && node.initializer && ts.isIdentifier(node.name)) {
        const init = ts.isAwaitExpression(node.initializer) ? node.initializer.expression : node.initializer;
        const isAwait = ts.isAwaitExpression(node.initializer);
        if (ts.isCallExpression(init)) {
          const calleeName = init.expression.getText(sf).split('.').pop() ?? '';
          const targetModule = importedSymbolToModule.get(calleeName);
          if (targetModule && !seenCallees.has(`${calleeName}:${targetModule}`)) {
            seenCallees.add(`${calleeName}:${targetModule}`);
            steps.push({
              callee: calleeName,
              targetModule,
              assignedTo: node.name.text,
              argSummary: init.arguments.map((a) => a.getText(sf).slice(0, 28)).slice(0, 3).join(', '),
              isAsync: isAwait,
              conditionalGuard: activeGuard,
            });
          }
        }
      } else if (ts.isCallExpression(node)) {
        const calleeName = node.expression.getText(sf).split('.').pop() ?? '';
        const targetModule = importedSymbolToModule.get(calleeName);
        if (targetModule && !seenCallees.has(`${calleeName}:${targetModule}`)) {
          seenCallees.add(`${calleeName}:${targetModule}`);
          const isAwait = Boolean(node.parent && ts.isAwaitExpression(node.parent));
          steps.push({
            callee: calleeName,
            targetModule,
            argSummary: node.arguments.map((a) => a.getText(sf).slice(0, 28)).slice(0, 3).join(', '),
            isAsync: isAwait,
            conditionalGuard: activeGuard,
          });
        }
      }

      ts.forEachChild(node, (child) => visit(child, activeGuard));
    };

    visit(body);

    const distinctModules = new Set(steps.map((s) => s.targetModule).filter(Boolean));
    if (distinctModules.size >= 2) {
      const range = getLineRange(body);
      callFlows.push({
        orchestratorFile: filePath,
        orchestratorFunction: fnName,
        params,
        isAsync,
        steps: steps.slice(0, 8),
        conditionalGuards: conditionalGuards.slice(0, 3),
        confidence: 'verified_call_flow',
        ...range,
      });
    }
  };

  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
      collectCallFlow(
        stmt.name.text,
        stmt.body,
        stmt.parameters.map((p) => p.name.getText(sf)).slice(0, 4),
        hasAsyncModifier(stmt)
      );
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
        ) {
          collectCallFlow(
            decl.name.text,
            decl.initializer.body,
            decl.initializer.parameters.map((p) => p.name.getText(sf)).slice(0, 4),
            hasAsyncModifier(decl.initializer)
          );
        }
      }
    } else if (ts.isExportAssignment(stmt) && ts.isObjectLiteralExpression(stmt.expression)) {
      for (const prop of stmt.expression.properties) {
        if (ts.isMethodDeclaration(prop) && prop.body) {
          collectCallFlow(
            `default.${prop.name.getText(sf)}`,
            prop.body,
            prop.parameters.map((p) => p.name.getText(sf)).slice(0, 4),
            hasAsyncModifier(prop)
          );
        } else if (
          ts.isPropertyAssignment(prop) &&
          (ts.isArrowFunction(prop.initializer) || ts.isFunctionExpression(prop.initializer))
        ) {
          collectCallFlow(
            `default.${prop.name.getText(sf)}`,
            prop.initializer.body,
            prop.initializer.parameters.map((p) => p.name.getText(sf)).slice(0, 4),
            hasAsyncModifier(prop.initializer)
          );
        }
      }
    }
  }

  return {
    filePath,
    subsystem: getSubsystemKey(filePath),
    language: filePath.endsWith('.ts') || filePath.endsWith('.tsx') ? 'TypeScript' : 'JavaScript',
    moduleDocSummary: extractLeadingDocstring(source),
    exports: exportsList.slice(0, 14),
    imports: importsList,
    externalPackages: Array.from(externalPackages),
    pairedTestFiles: findPairedTestFiles(filePath, treePaths),
    callFlows,
    hasDynamicRuntimeSignals: detectDynamicRuntimeSignals(source),
  };
}

function lineNumberAtOffset(source: string, index: number): number {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function estimateGenericBlockEndLine(
  lines: string[],
  startLine: number,
  ext: string
): number {
  const maxEnd = Math.min(lines.length, startLine + 40);
  const startIdx = Math.max(0, startLine - 1);
  if (ext === 'py') {
    const baseIndent = (lines[startIdx] ?? '').match(/^(\s*)/)?.[1].length ?? 0;
    let lastNonEmpty = startLine;
    for (let i = startIdx + 1; i < maxEnd; i++) {
      const raw = lines[i];
      if (!raw || raw.trim() === '') continue;
      const indent = raw.match(/^(\s*)/)?.[1].length ?? 0;
      if (indent <= baseIndent) break;
      lastNonEmpty = i + 1;
    }
    return Math.max(startLine, lastNonEmpty);
  }
  if (ext === 'rb') {
    const baseIndent = (lines[startIdx] ?? '').match(/^(\s*)/)?.[1].length ?? 0;
    for (let i = startIdx + 1; i < maxEnd; i++) {
      const raw = lines[i];
      if (!raw) continue;
      const indent = raw.match(/^(\s*)/)?.[1].length ?? 0;
      if (indent === baseIndent && /^\s*end\b/.test(raw)) {
        return i + 1;
      }
    }
    return Math.min(lines.length, startLine + 8);
  }
  // Brace-delimited languages (Java, Kotlin, C#, Go, Rust)
  let depth = 0;
  let sawBrace = false;
  for (let i = startIdx; i < maxEnd; i++) {
    const line = lines[i] ?? '';
    for (const ch of line) {
      if (ch === '{') {
        depth += 1;
        sawBrace = true;
      } else if (ch === '}') {
        depth -= 1;
        if (sawBrace && depth <= 0) return i + 1;
      }
    }
  }
  return Math.min(lines.length, startLine + 8);
}

function analyzeGenericLanguageFile(
  filePath: string,
  source: string,
  treePaths: string[]
): AnalyzedSourceModule {
  const ext = (filePath.split('.').pop() ?? '').toLowerCase();
  const langMap: Record<string, string> = {
    py: 'Python',
    go: 'Go',
    rs: 'Rust',
    java: 'Java',
    kt: 'Kotlin',
    rb: 'Ruby',
    cs: 'C#',
  };
  const exportsList: ExportedSymbolInfo[] = [];
  const externalPackages = new Set<string>();
  const lines = source.split(/\r?\n/);

  const pushSymbol = (
    name: string,
    kind: ExportedSymbolInfo['kind'],
    index: number | undefined,
    extra?: Partial<ExportedSymbolInfo>
  ) => {
    const startLine = lineNumberAtOffset(source, index ?? 0);
    const endLine = estimateGenericBlockEndLine(lines, startLine, ext);
    exportsList.push({ name, kind, startLine, endLine, ...extra });
  };

  if (ext === 'py') {
    for (const m of source.matchAll(/^(?:async\s+)?def\s+([a-zA-Z][a-zA-Z0-9_]*)\s*\(([^)]*)\)/gm)) {
      if (!m[1].startsWith('_')) {
        pushSymbol(m[1], 'function', m.index, { isAsync: m[0].startsWith('async') });
      }
    }
    for (const m of source.matchAll(/^class\s+([A-Z][a-zA-Z0-9_]*)/gm)) {
      pushSymbol(m[1], 'class', m.index);
    }
    for (const m of source.matchAll(/^(?:from|import)\s+([a-zA-Z0-9_]+)/gm)) {
      if (!/^(os|sys|re|json|typing|pathlib|dataclasses|collections|asyncio|logging|time|datetime)$/.test(m[1])) {
        externalPackages.add(m[1]);
      }
    }
  } else if (ext === 'go') {
    for (const m of source.matchAll(/^func\s+(?:\([^)]+\)\s+)?([A-Z][a-zA-Z0-9_]*)\s*\(/gm)) {
      pushSymbol(m[1], 'function', m.index);
    }
    for (const m of source.matchAll(/^type\s+([A-Z][a-zA-Z0-9_]*)\s+(?:struct|interface)/gm)) {
      pushSymbol(m[1], 'interface', m.index);
    }
  } else if (ext === 'rs') {
    for (const m of source.matchAll(/^pub\s+(?:async\s+)?fn\s+([a-zA-Z0-9_]+)/gm)) {
      pushSymbol(m[1], 'function', m.index, { isAsync: m[0].includes('async') });
    }
    for (const m of source.matchAll(/^pub\s+(?:struct|enum|trait)\s+([A-Z][a-zA-Z0-9_]*)/gm)) {
      pushSymbol(m[1], 'interface', m.index);
    }
  } else if (ext === 'java' || ext === 'kt' || ext === 'cs') {
    for (const m of source.matchAll(/public\s+(?:abstract\s+|final\s+)?(?:class|interface|record|enum)\s+([A-Z][a-zA-Z0-9_]*)/g)) {
      pushSymbol(m[1], 'class', m.index);
    }
    for (const m of source.matchAll(/^\s*public\s+(?:static\s+)?(?:final\s+)?[A-Za-z0-9_<>, ?\[\]]+\s+([a-z][a-zA-Z0-9_]*)\s*\(/gm)) {
      if (!/^(equals|hashCode|toString|main)$/.test(m[1])) {
        pushSymbol(m[1], 'function', m.index);
      }
    }
    for (const m of source.matchAll(/^import\s+(?:org\.springframework|io\.|com\.|net\.)([a-zA-Z0-9_]+)/gm)) {
      externalPackages.add(m[1]);
    }
  } else if (ext === 'rb') {
    for (const m of source.matchAll(/^\s*(?:class|module)\s+([A-Z][a-zA-Z0-9_:]*)/gm)) {
      pushSymbol(m[1], 'class', m.index);
    }
    for (const m of source.matchAll(/^\s*def\s+(?:self\.)?([a-z][a-zA-Z0-9_!?]*)/gm)) {
      if (!m[1].startsWith('_')) {
        pushSymbol(m[1], 'function', m.index);
      }
    }
    for (const m of source.matchAll(/^\s*require\s+['"]([a-zA-Z0-9_/-]+)['"]/gm)) {
      externalPackages.add(m[1].split('/')[0]);
    }
  }

  return {
    filePath,
    subsystem: getSubsystemKey(filePath),
    language: langMap[ext] ?? ext.toUpperCase(),
    moduleDocSummary: extractLeadingDocstring(source),
    exports: exportsList.slice(0, 12),
    imports: [],
    externalPackages: Array.from(externalPackages),
    pairedTestFiles: findPairedTestFiles(filePath, treePaths),
    callFlows: [],
    hasDynamicRuntimeSignals: detectDynamicRuntimeSignals(source),
  };
}

function extractArchitectureDocSections(docs: RepoDocExcerpt[]): ArchitectureDocSection[] {
  const sections: ArchitectureDocSection[] = [];
  for (const doc of docs) {
    if (/contributing\.md$/i.test(doc.path)) continue;
    const lines = doc.excerpt.split(/\r?\n/);
    let currentHeading = doc.path.split('/').pop() ?? doc.path;
    let buffer: string[] = [];

    const flush = () => {
      const prose = buffer
        .filter((l) => !l.startsWith('```') && !l.startsWith('|---'))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (prose.length >= 60) {
        sections.push({
          docPath: doc.path,
          docUrl: doc.url,
          heading: currentHeading.replace(/^#+\s*/, '').trim(),
          summary: prose.length > 280 ? `${prose.slice(0, 277).replace(/\s+\S*$/, '')}…` : prose,
        });
      }
      buffer = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (/^#{1,3}\s+/.test(line)) {
        flush();
        currentHeading = line;
      } else if (line.length > 0) {
        buffer.push(line);
      }
    }
    flush();
  }
  return sections.slice(0, 8);
}

const TEST_FILENAME_REGEX =
  /\.(test|spec)\.[a-z]+$|Tests?\.java$|_test\.(go|py|rs)$|(^|\/)test_[^/]+\.py$/i;

const TEST_DIR_REGEX = /(^|\/)(__tests__|test|tests|spec|specs)\//i;

const NON_RUNTIME_FIXTURE_REGEX = /(^|\/)(__mocks__|fixtures|examples|benchmarks)\//i;

/**
 * Identifies test, spec, fixture, or example paths that must NEVER be treated
 * as production runtime entrypoints or HTTP/MCP execution flows.
 * Note: Maven/Gradle `src/main/...` paths may contain a Java package named `.test.`
 * (e.g. `src/main/java/com/acme/test/app/Controller.java`) and remain production code
 * unless their filename itself is a test file.
 */
export function isTestOrFixturePath(filePath: string): boolean {
  if (TEST_FILENAME_REGEX.test(filePath) || NON_RUNTIME_FIXTURE_REGEX.test(filePath)) {
    return true;
  }
  if (/(^|\/)src\/main\//i.test(filePath)) {
    return false;
  }
  return TEST_DIR_REGEX.test(filePath);
}

function extractExposedSurfaces(filePath: string, source: string, importedNames: Set<string>): ExposedSurface[] {
  if (isTestOrFixturePath(filePath)) return [];
  const surfaces: ExposedSurface[] = [];
  const seen = new Set<string>();

  // HTTP routes (Hono / Express / Fastify): app.get('/api/...', ...) or router.post('/...', ...)
  const httpRx = /\b(?:app|router|server)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/gi;
  for (const m of source.matchAll(httpRx)) {
    const method = m[1].toUpperCase();
    const path = m[2];
    const key = `http:${method}:${path}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const startLine = lineNumberAtOffset(source, m.index ?? 0);
    const window = source.slice(m.index ?? 0, (m.index ?? 0) + 1800);
    const invoked = Array.from(importedNames).filter((name) =>
      new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(`).test(window)
    );
    surfaces.push({
      kind: 'http_route',
      method,
      nameOrPath: path,
      filePath,
      invokedSymbols: invoked.slice(0, 6),
      startLine,
      endLine: startLine + 8,
    });
  }

  // Spring Boot / JAX-RS HTTP routes (Java / Kotlin): @GetMapping("/api/..."), @PostMapping(value = "/...")
  if (/\.(java|kt)$/i.test(filePath)) {
    const classPrefixMatch = source.match(/@RequestMapping\s*\(\s*(?:value\s*=\s*)?["']([^"']+)["']/);
    const classPrefix = classPrefixMatch ? classPrefixMatch[1].replace(/\/$/, '') : '';
    const springRx = /@(Get|Post|Put|Patch|Delete)Mapping\s*(?:\(\s*(?:(?:value|path)\s*=\s*)?["']([^"']*)["']|\(\s*\))?/g;
    for (const m of source.matchAll(springRx)) {
      const method = m[1].toUpperCase();
      const rawPath = m[2] ?? '';
      const fullPath = `${classPrefix}${rawPath.startsWith('/') || !rawPath ? rawPath : `/${rawPath}`}` || '/';
      const key = `http:${method}:${fullPath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const startLine = lineNumberAtOffset(source, m.index ?? 0);
      surfaces.push({
        kind: 'http_route',
        method,
        nameOrPath: fullPath,
        filePath,
        invokedSymbols: [],
        startLine,
        endLine: startLine + 8,
      });
    }
  }

  // Ruby on Rails routes (config/routes.rb)
  if (/(^|\/)routes\.rb$/i.test(filePath)) {
    const railsVerbRx = /^\s*(get|post|put|patch|delete)\s+['"]([^'"]+)['"]/gim;
    for (const m of source.matchAll(railsVerbRx)) {
      const method = m[1].toUpperCase();
      const path = m[2].startsWith('/') ? m[2] : `/${m[2]}`;
      const key = `http:${method}:${path}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const startLine = lineNumberAtOffset(source, m.index ?? 0);
      surfaces.push({
        kind: 'http_route',
        method,
        nameOrPath: path,
        filePath,
        invokedSymbols: [],
        startLine,
        endLine: startLine + 2,
      });
    }
    const railsResRx = /^\s*resources?\s+:([a-zA-Z0-9_]+)/gm;
    for (const m of source.matchAll(railsResRx)) {
      const path = `/${m[1]}`;
      const key = `http:RESOURCE:${path}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const startLine = lineNumberAtOffset(source, m.index ?? 0);
      surfaces.push({
        kind: 'http_route',
        method: 'GET',
        nameOrPath: path,
        filePath,
        invokedSymbols: [],
        startLine,
        endLine: startLine + 2,
      });
    }
  }

  // MCP tool registrations: server.tool('write_note', ...) or registerTool('search', ...)
  const mcpRx = /\b(?:server\.tool|mcp\.tool|registerTool)\(\s*['"`]([a-zA-Z0-9_.:-]+)['"`]/g;
  for (const m of source.matchAll(mcpRx)) {
    const toolName = m[1];
    const key = `mcp:${toolName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const startLine = lineNumberAtOffset(source, m.index ?? 0);
    const window = source.slice(m.index ?? 0, (m.index ?? 0) + 1200);
    const invoked = Array.from(importedNames).filter((name) =>
      new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(`).test(window)
    );
    surfaces.push({
      kind: 'mcp_tool',
      nameOrPath: toolName,
      filePath,
      invokedSymbols: invoked.slice(0, 5),
      startLine,
      endLine: startLine + 8,
    });
  }

  return surfaces.slice(0, 20);
}

function extractValidationSchemas(filePath: string, source: string): ValidationSchemaInfo[] {
  const schemas: ValidationSchemaInfo[] = [];
  const rx = /(?:const|export\s+const)\s+([A-Za-z0-9_]+Schema)\s*=\s*z\.object\(\s*\{([\s\S]{1,900}?)\}\s*\)/g;
  for (const m of source.matchAll(rx)) {
    const name = m[1];
    const body = m[2];
    const fields = Array.from(body.matchAll(/^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/gm))
      .map((fm) => fm[1])
      .slice(0, 8);
    schemas.push({ name, filePath, fields });
  }
  return schemas;
}

function extractTestGuarantees(filePath: string, source: string): TestGuarantee | null {
  const suiteMatch = source.match(/\bdescribe\(\s*['"`]([^'"`]{4,140})['"`]/);
  const assertions: string[] = [];
  const itRx = /\b(?:it|test)\(\s*['"`]([^'"`]{6,160})['"`]/g;
  for (const m of source.matchAll(itRx)) {
    const label = m[1].trim();
    if (!assertions.includes(label)) assertions.push(label);
  }
  // Python pytest functions
  if (filePath.endsWith('.py')) {
    for (const m of source.matchAll(/^(?:async\s+)?def\s+(test_[a-zA-Z0-9_]+)/gm)) {
      assertions.push(m[1].replace(/^test_/, '').replace(/_/g, ' '));
    }
  }
  // Java / Kotlin JUnit @Test methods
  if (/\.(java|kt)$/i.test(filePath)) {
    for (const m of source.matchAll(/@Test\b[\s\S]{0,160}?\b(?:void|fun)\s+([a-zA-Z0-9_]+)\s*\(/g)) {
      const label = m[1]
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .trim();
      if (label.length >= 4 && !assertions.includes(label)) assertions.push(label);
    }
  }
  if (assertions.length === 0) return null;
  return {
    testFile: filePath,
    suite: suiteMatch?.[1]?.trim(),
    assertions: assertions.slice(0, 8),
  };
}

function extractConcreteRuntimeDeps(source: string): Array<{ name: string; kind: 'env_var' | 'worker_binding' }> {
  const found: Array<{ name: string; kind: 'env_var' | 'worker_binding' }> = [];
  const seen = new Set<string>();
  const envVarNames = new Set<string>();
  for (const m of source.matchAll(/process\.env\.([A-Z][A-Z0-9_]{2,})/g)) {
    envVarNames.add(m[1]);
    const key = `env:${m[1]}`;
    if (!seen.has(key)) {
      seen.add(key);
      found.push({ name: m[1], kind: 'env_var' });
    }
  }
  for (const m of source.matchAll(/(?<!process\.)\b(?:this\.)?env\.([A-Z][A-Z0-9_]{1,})/g)) {
    if (envVarNames.has(m[1])) continue;
    const key = `binding:${m[1]}`;
    if (!seen.has(key)) {
      seen.add(key);
      found.push({ name: `env.${m[1]}`, kind: 'worker_binding' });
    }
  }
  return found;
}

/**
 * Builds the 3-Level Repository Knowledge Model from dynamically ingested sources, tests & docs.
 */
export function buildRepositoryKnowledgeModel(dataset: RawGitHubDataset): RepositoryKnowledgeModel {
  const treePaths = dataset.stackInspection?.treePaths ?? [];
  const treeSet = new Set(treePaths);
  const sampledSources = dataset.stackInspection?.sampledSources ?? {};
  const modules: AnalyzedSourceModule[] = [];
  const exposedSurfaces: ExposedSurface[] = [];
  const validationSchemas: ValidationSchemaInfo[] = [];
  const testGuarantees: TestGuarantee[] = [];
  const runtimeDepMap = new Map<string, ConcreteRuntimeDependency>();

  for (const [filePath, source] of Object.entries(sampledSources)) {
    if (!source || source.trim().length < 20) continue;

    if (NON_RUNTIME_FIXTURE_REGEX.test(filePath)) {
      continue;
    }

    if (isTestOrFixturePath(filePath)) {
      const guarantee = extractTestGuarantees(filePath, source);
      if (guarantee) testGuarantees.push(guarantee);
      continue;
    }

    const mod = /\.(ts|tsx|js|jsx|mjs)$/i.test(filePath)
      ? analyzeTypeScriptFile(filePath, source, treePaths, treeSet)
      : analyzeGenericLanguageFile(filePath, source, treePaths);
    modules.push(mod);

    const importedNames = new Set(mod.imports.flatMap((imp) => imp.importedNames));
    exposedSurfaces.push(...extractExposedSurfaces(filePath, source, importedNames));
    validationSchemas.push(...extractValidationSchemas(filePath, source));

    for (const dep of extractConcreteRuntimeDeps(source)) {
      const existing = runtimeDepMap.get(dep.name);
      if (existing) {
        if (!existing.files.includes(filePath)) existing.files.push(filePath);
      } else {
        runtimeDepMap.set(dep.name, { name: dep.name, kind: dep.kind, files: [filePath] });
      }
    }
  }

  const runtimeDependencies = Array.from(runtimeDepMap.values());
  const allCallFlows = modules
    .flatMap((m) => m.callFlows)
    .sort((a, b) => b.steps.length - a.steps.length);

  const archDocs: RepoDocExcerpt[] = [
    ...(dataset.architectureDocs ?? []),
    ...(dataset.architectureDoc &&
    !(dataset.architectureDocs ?? []).some((d) => d.path === dataset.architectureDoc?.path)
      ? [dataset.architectureDoc]
      : []),
  ];
  const docSections = extractArchitectureDocSections(archDocs);

  // Dependency -> Subsystems map (verified by real imports in analyzed code!)
  const dependencyToSubsystems: Record<string, string[]> = {};
  for (const mod of modules) {
    for (const pkg of mod.externalPackages) {
      const list = dependencyToSubsystems[pkg] ?? [];
      if (!list.includes(mod.subsystem)) list.push(mod.subsystem);
      dependencyToSubsystems[pkg] = list;
    }
  }

  const globalRuntimeLimitations: string[] = [];
  if (runtimeDependencies.length > 0) {
    globalRuntimeLimitations.push(
      `Runtime-configured variables/bindings observed in code: ${runtimeDependencies
        .slice(0, 8)
        .map((d) => d.name)
        .join(', ')}.`
    );
  }
  for (const sig of new Set(modules.flatMap((m) => m.hasDynamicRuntimeSignals))) {
    globalRuntimeLimitations.push(sig);
  }
  if (globalRuntimeLimitations.length === 0) {
    globalRuntimeLimitations.push(
      'Static analysis verifies structural exports and call order, but runtime configuration, external I/O, and conditional branches depend on execution state.'
    );
  }

  const mechanisms: MechanismDossier[] = [];

  // 1. Primary Orchestration / Execution Pipeline Mechanism (Behavioral AST Proof!)
  if (allCallFlows.length > 0) {
    const primaryFlow = allCallFlows[0];
    const flowFiles = Array.from(
      new Set([
        primaryFlow.orchestratorFile,
        ...primaryFlow.steps.map((s) => s.targetModule).filter((x): x is string => Boolean(x)),
      ])
    );
    const flowModules = modules.filter((m) => flowFiles.includes(m.filePath));
    const stepLabels = primaryFlow.steps.map(
      (s) => `${s.callee}()${s.targetModule ? ` [${s.targetModule.split('/').pop()}]` : ''}`
    );

    const detailsEn = primaryFlow.steps.map((s, idx) => {
      const targetMod = modules.find((m) => m.filePath === s.targetModule);
      const targetSym = targetMod?.exports.find((e) => e.name === s.callee);
      const desc = targetSym?.docSummary ?? targetMod?.moduleDocSummary;
      return `${idx + 1}. ${s.isAsync ? 'await ' : ''}${s.callee}(${s.argSummary ?? ''})${s.assignedTo ? ` → ${s.assignedTo}` : ''} (${s.targetModule ?? 'local'})${desc ? `: ${desc}` : ''}`;
    });
    const detailsPt = primaryFlow.steps.map((s, idx) => {
      const targetMod = modules.find((m) => m.filePath === s.targetModule);
      const targetSym = targetMod?.exports.find((e) => e.name === s.callee);
      const desc = targetSym?.docSummary ?? targetMod?.moduleDocSummary;
      return `${idx + 1}. ${s.isAsync ? 'await ' : ''}${s.callee}(${s.argSummary ?? ''})${s.assignedTo ? ` → ${s.assignedTo}` : ''} em \`${s.targetModule ?? 'local'}\`${desc ? ` — ${desc}` : ''}`;
    });

    mechanisms.push({
      id: 'mech-orchestration-pipeline',
      kind: 'orchestration_pipeline',
      titleEn: `Execution Pipeline in ${primaryFlow.orchestratorFunction}() (${primaryFlow.orchestratorFile.split('/').pop()})`,
      titlePt: `Pipeline de Execução em ${primaryFlow.orchestratorFunction}() (${primaryFlow.orchestratorFile.split('/').pop()})`,
      subsystem: getSubsystemKey(primaryFlow.orchestratorFile),
      summaryEn: `Behavioral AST analysis of \`${primaryFlow.orchestratorFile}\` confirms that \`${primaryFlow.orchestratorFunction}(${primaryFlow.params.join(', ')})\` orchestrates ${primaryFlow.steps.length} verified stage(s) across ${flowFiles.length} internal modules.`,
      summaryPt: `A análise comportamental (AST) de \`${primaryFlow.orchestratorFile}\` confirma que \`${primaryFlow.orchestratorFunction}(${primaryFlow.params.join(', ')})\` orquestra ${primaryFlow.steps.length} etapa(s) verificada(s) entre ${flowFiles.length} módulos internos.`,
      files: flowFiles,
      keySymbols: [primaryFlow.orchestratorFunction, ...primaryFlow.steps.map((s) => s.callee)],
      externalDeps: Array.from(new Set(flowModules.flatMap((m) => m.externalPackages))),
      pairedTests: Array.from(new Set(flowModules.flatMap((m) => m.pairedTestFiles))),
      verifiedFlowSteps: stepLabels,
      mechanismDetailsEn: detailsEn,
      mechanismDetailsPt: detailsPt,
      confidence: 'verified_call_flow',
      runtimeLimitations: [
        ...(primaryFlow.conditionalGuards.length > 0
          ? [`Conditional branches observed in AST: ${primaryFlow.conditionalGuards.join('; ')}.`]
          : []),
        ...globalRuntimeLimitations.slice(0, 2),
      ],
    });
  }

  // 2. Subsystem Mechanisms (Grouped dynamically from analyzed modules)
  const modsBySubsystem = new Map<string, AnalyzedSourceModule[]>();
  for (const mod of modules) {
    const list = modsBySubsystem.get(mod.subsystem) ?? [];
    list.push(mod);
    modsBySubsystem.set(mod.subsystem, list);
  }

  const rankedSubsystems = [...modsBySubsystem.entries()]
    .filter(
      ([, mods]) =>
        mods.length >= 2 ||
        mods.some((m) => m.callFlows.length > 0 || m.exports.filter((e) => e.kind === 'function' || e.kind === 'class').length >= 3)
    )
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4);

  for (const [subKey, mods] of rankedSubsystems) {
    const allExports = mods.flatMap((m) =>
      m.exports.filter((e) => e.kind === 'function' || e.kind === 'class').map((e) => e.name)
    );
    const allDeps = Array.from(new Set(mods.flatMap((m) => m.externalPackages)));
    const allTests = Array.from(new Set(mods.flatMap((m) => m.pairedTestFiles)));
    const detailsEn = mods.slice(0, 5).map((m) => {
      const fns = m.exports
        .filter((e) => e.kind === 'function' || e.kind === 'class')
        .slice(0, 3)
        .map((e) => `\`${e.name}${e.kind === 'function' ? '()' : ''}\``)
        .join(', ');
      return `\`${m.filePath}\` (${fns || `${m.exports.length} exports`})${m.moduleDocSummary ? `: ${m.moduleDocSummary}` : ''}`;
    });
    const detailsPt = mods.slice(0, 5).map((m) => {
      const fns = m.exports
        .filter((e) => e.kind === 'function' || e.kind === 'class')
        .slice(0, 3)
        .map((e) => `\`${e.name}${e.kind === 'function' ? '()' : ''}\``)
        .join(', ');
      return `\`${m.filePath}\` (${fns || `${m.exports.length} símbolos`})${m.moduleDocSummary ? ` — ${m.moduleDocSummary}` : ''}`;
    });

    mechanisms.push({
      id: `mech-sub-${subKey.replace(/[^a-z0-9]/gi, '-')}`,
      kind: 'subsystem_mechanism',
      titleEn: `Inside ${subKey}/: Modules, Contracts & Responsibilities`,
      titlePt: `Por Dentro de ${subKey}/: Módulos, Contratos & Responsabilidades`,
      subsystem: subKey,
      summaryEn: `Static inspection of ${mods.length} core file(s) in \`${subKey}/\` exposes ${allExports.length} exported functions/classes${allDeps.length > 0 ? ` relying on ${allDeps.slice(0, 5).join(', ')}` : ''}${allTests.length > 0 ? ` and verified by ${allTests.length} paired test suite(s)` : ''}.`,
      summaryPt: `A inspeção estática de ${mods.length} arquivo(s) central(is) em \`${subKey}/\` revela ${allExports.length} função(ões)/classe(s) exportada(s)${allDeps.length > 0 ? ` apoiada(s) em ${allDeps.slice(0, 5).join(', ')}` : ''}${allTests.length > 0 ? ` e coberta(s) por ${allTests.length} suíte(s) de teste pareada(s)` : ''}.`,
      files: mods.map((m) => m.filePath),
      keySymbols: allExports.slice(0, 8),
      externalDeps: allDeps,
      pairedTests: allTests,
      verifiedFlowSteps: [],
      mechanismDetailsEn: detailsEn,
      mechanismDetailsPt: detailsPt,
      confidence: 'verified_structural',
      runtimeLimitations: globalRuntimeLimitations.slice(0, 2),
    });
  }

  // 3. Documented Architecture & Invariants (from real docs/ARCHITECTURE.md etc.)
  if (docSections.length >= 2) {
    const docPaths = Array.from(new Set(docSections.map((s) => s.docPath)));
    mechanisms.push({
      id: 'mech-documented-architecture',
      kind: 'documented_architecture',
      titleEn: `Documented System Design & Invariants (${docPaths[0].split('/').pop()})`,
      titlePt: `Arquitetura Documentada & Invariantes do Sistema (${docPaths[0].split('/').pop()})`,
      summaryEn: `Extracted ${docSections.length} architectural section(s) directly from ${docPaths.join(', ')} describing system invariants, boundaries, and design intent.`,
      summaryPt: `Extraídas ${docSections.length} seção(ões) arquitetural(is) diretamente de ${docPaths.join(', ')} descrevendo invariantes do sistema, fronteiras e decisões de design.`,
      files: docPaths,
      keySymbols: docSections.map((s) => s.heading).slice(0, 6),
      externalDeps: [],
      pairedTests: [],
      verifiedFlowSteps: [],
      mechanismDetailsEn: docSections.slice(0, 5).map((s) => `**${s.heading}:** ${s.summary}`),
      mechanismDetailsPt: docSections.slice(0, 5).map((s) => `**${s.heading}:** ${s.summary}`),
      confidence: 'documented_architecture',
      runtimeLimitations: [
        'Architecture documentation expresses intended invariants; individual runtime enforcement must be cross-checked against source code and tests.',
      ],
    });
  }

  return {
    analyzedFileCount: modules.length,
    analyzedTestCount: testGuarantees.length,
    modules,
    callFlows: allCallFlows,
    exposedSurfaces,
    validationSchemas,
    testGuarantees,
    runtimeDependencies,
    docSections,
    mechanisms,
    dependencyToSubsystems,
    globalRuntimeLimitations,
  };
}
