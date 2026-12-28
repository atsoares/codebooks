import { useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type ArchitectureDiagramIR,
  type DiagramLayerKind,
} from '../types/storybook';

interface DiagramCardProps {
  diagram: ArchitectureDiagramIR;
  readingLanguage: ReadingLanguage;
  allowExternalLinks: boolean;
}

const LAYER_ORDER: DiagramLayerKind[] = ['entry', 'core', 'data', 'infra', 'external'];

function layerHeading(layer: DiagramLayerKind, isPt: boolean): string {
  switch (layer) {
    case 'entry':
      return isPt ? 'Entrada & Superfície' : 'Entry & Surface';
    case 'core':
      return isPt ? 'Núcleo & Domínio' : 'Core Engine & Domain';
    case 'data':
      return isPt ? 'Estado & Dados' : 'State & Persistence';
    case 'infra':
      return isPt ? 'Build & Runtime' : 'Build & Runtime';
    case 'external':
      return isPt ? 'Dependências Externas' : 'External Packages';
  }
}

function isSafeHttpUrl(url: string | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

/**
 * Deterministic Architecture & Execution Flow Diagram Card.
 * Renders typed ArchitectureDiagramIR layers, clickable verified file nodes,
 * and directed relationships with zero CDN dependency — plus a syntax-validated Mermaid toggle.
 */
export function DiagramCard({
  diagram,
  readingLanguage,
  allowExternalLinks,
}: DiagramCardProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [showMermaid, setShowMermaid] = useState(false);
  const [copied, setCopied] = useState(false);

  const nodeLabelById = new Map(diagram.nodes.map((n) => [n.id, n.label]));

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(diagram.mermaidCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="ds-diagram-card">
      <div className="ds-diagram-header">
        <div>
          <span className="ds-diagram-eyebrow">
            {diagram.kind === 'execution_flow'
              ? isPt
                ? 'FLUXO VERIFICADO (AST)'
                : 'VERIFIED EXECUTION FLOW (AST)'
              : isPt
                ? 'MAPA ARQUITETURAL (DETERMINÍSTICO)'
                : 'ARCHITECTURE MAP (DETERMINISTIC)'}
          </span>
          <figcaption className="ds-diagram-title">
            {resolveLocalizedText(diagram.title, readingLanguage)}
          </figcaption>
        </div>

        <button
          type="button"
          className="ds-btn ds-btn-ghost ds-diagram-toggle"
          aria-expanded={showMermaid}
          onClick={() => setShowMermaid((v) => !v)}
        >
          {showMermaid
            ? isPt
              ? 'Ocultar Mermaid'
              : 'Hide Mermaid'
            : isPt
              ? 'Ver Mermaid'
              : 'View Mermaid'}
        </button>
      </div>

      <div className="ds-diagram-layers">
        {LAYER_ORDER.map((layer) => {
          const group = diagram.nodes.filter((n) => n.layer === layer);
          if (group.length === 0) return null;
          return (
            <div key={layer} className={`ds-diagram-layer is-${layer}`}>
              <span className="ds-diagram-layer-label">{layerHeading(layer, isPt)}</span>
              <div className="ds-diagram-nodes">
                {group.map((node) => {
                  const content = (
                    <>
                      <strong className="ds-diagram-node-label">{node.label}</strong>
                      {node.sublabel ? (
                        <span className="ds-diagram-node-sub">{node.sublabel}</span>
                      ) : null}
                    </>
                  );

                  if (allowExternalLinks && isSafeHttpUrl(node.url)) {
                    return (
                      <a
                        key={node.id}
                        href={node.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ds-diagram-node is-link"
                        title={node.filePath ?? node.label}
                      >
                        {content}
                      </a>
                    );
                  }
                  return (
                    <span
                      key={node.id}
                      className="ds-diagram-node"
                      title={node.filePath ?? node.label}
                    >
                      {content}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {diagram.edges.length > 0 && (
        <div className="ds-diagram-edges" aria-label={isPt ? 'Relações verificadas' : 'Verified connections'}>
          {diagram.edges.slice(0, 8).map((edge, idx) => (
            <span key={`${edge.from}-${edge.to}-${idx}`} className="ds-diagram-edge-pill">
              <span>{nodeLabelById.get(edge.from) ?? edge.from}</span>
              <span className="ds-diagram-edge-arrow" aria-hidden="true">
                →
              </span>
              <span>{nodeLabelById.get(edge.to) ?? edge.to}</span>
              {edge.label ? <em className="ds-diagram-edge-tag">{edge.label}</em> : null}
            </span>
          ))}
        </div>
      )}

      <p className="ds-diagram-caption">{resolveLocalizedText(diagram.caption, readingLanguage)}</p>

      {showMermaid && (
        <div className="ds-diagram-mermaid-panel">
          <div className="ds-diagram-mermaid-bar">
            <span>Mermaid (validated IR)</span>
            <button
              type="button"
              className="ds-btn ds-btn-ghost ds-diagram-toggle"
              onClick={handleCopyMermaid}
            >
              {copied ? (isPt ? 'Copiado!' : 'Copied!') : isPt ? 'Copiar' : 'Copy'}
            </button>
          </div>
          <pre className="ds-code-block">
            <code>{diagram.mermaidCode}</code>
          </pre>
        </div>
      )}
    </figure>
  );
}
