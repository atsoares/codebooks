import { useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type ProjectReadinessKind,
  type RealityCheckProfile,
} from '../types/storybook';

interface RealityCheckCardProps {
  profile: RealityCheckProfile;
  readingLanguage: ReadingLanguage;
  defaultExpanded?: boolean;
}

function readinessBadgeLabel(kind: ProjectReadinessKind, isPt: boolean): string {
  switch (kind) {
    case 'ready_application':
      return isPt ? 'Aplicação Executável' : 'Runnable Application';
    case 'cli_tool':
      return isPt ? 'Ferramenta CLI' : 'CLI Tool';
    case 'developer_library':
      return isPt ? 'Biblioteca / Framework (Código)' : 'Developer Library / Framework';
    case 'template_or_starter':
      return isPt ? 'Template / Starter' : 'Starter Template';
    case 'experimental_script':
      return isPt ? 'Script / Automação Experimental' : 'Experimental Script / Automation';
    case 'documentation_or_spec':
      return isPt ? 'Documentação / Especificação' : 'Documentation / Specification';
  }
}

/**
 * Deterministic Reality Check & Practical Literacy Card (P1).
 * Answers honestly what a repository actually does, whether it is a ready app vs library,
 * external accounts/API keys, cost signals, what is NOT automated, and domain cautions.
 */
export function RealityCheckCard({
  profile,
  readingLanguage,
  defaultExpanded = true,
}: RealityCheckCardProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section
      className="ds-rc-card"
      aria-label={isPt ? 'Reality Check e Leitura Prática' : 'Reality Check & Practical Literacy'}
    >
      <div className="ds-rc-header">
        <div>
          <span className="ds-rc-eyebrow">
            {isPt ? 'REALITY CHECK · ANTES DE ADOTAR' : 'REALITY CHECK · BEFORE YOU USE IT'}
          </span>
          <div className="ds-rc-title-row">
            <h2 className="ds-rc-title">
              {isPt ? 'O que este projeto realmente é' : 'What this project actually is'}
            </h2>
            <span className="ds-rc-badge">{readinessBadgeLabel(profile.readinessKind, isPt)}</span>
          </div>
        </div>
        <button
          type="button"
          className="ds-btn ds-btn-ghost ds-diagram-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded
            ? isPt
              ? 'Recolher'
              : 'Collapse'
            : isPt
              ? 'Expandir'
              : 'Expand'}
        </button>
      </div>

      <p className="ds-rc-lead">{resolveLocalizedText(profile.whatItActuallyDoes, readingLanguage)}</p>
      <p className="ds-rc-readiness">
        {resolveLocalizedText(profile.readinessExplanation, readingLanguage)}
      </p>

      {expanded && (
        <div className="ds-rc-body">
          <div className="ds-rc-grid">
            <div className="ds-rc-box">
              <span className="ds-rc-box-label">
                {isPt ? 'CONHECIMENTOS NECESSÁRIOS' : 'REQUIRED SKILLS'}
              </span>
              <ul className="ds-rc-list">
                {profile.requiredSkills.map((skill, idx) => (
                  <li key={idx}>{resolveLocalizedText(skill, readingLanguage)}</li>
                ))}
              </ul>
            </div>

            <div className="ds-rc-box">
              <span className="ds-rc-box-label">
                {isPt ? 'CONTAS, CHAVES & SERVIÇOS EXTERNOS' : 'EXTERNAL ACCOUNTS, KEYS & SERVICES'}
              </span>
              {profile.externalRequirements.length > 0 ? (
                <ul className="ds-rc-list">
                  {profile.externalRequirements.map((req, idx) => (
                    <li key={idx}>
                      <strong>{req.name}</strong>{' '}
                      {req.optional && (
                        <span className="ds-rc-meta">
                          [{isPt ? 'opcional' : 'optional'}]
                        </span>
                      )}{' '}
                      <span className="ds-rc-meta">({req.evidenceFile})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ds-rc-empty">
                  {isPt
                    ? 'Nenhuma conta ou chave externa obrigatória detectada nos arquivos inspecionados.'
                    : 'No mandatory external accounts or API keys detected in inspected files.'}
                </p>
              )}
            </div>

            <div className="ds-rc-box">
              <span className="ds-rc-box-label">{isPt ? 'SINAIS DE CUSTO' : 'COST SIGNALS'}</span>
              <ul className="ds-rc-list">
                {profile.costSignals.map((cost, idx) => (
                  <li key={idx}>{resolveLocalizedText(cost, readingLanguage)}</li>
                ))}
              </ul>
            </div>

            <div className="ds-rc-box">
              <span className="ds-rc-box-label">
                {isPt ? 'LIMITAÇÕES & O QUE NÃO É AUTOMATIZADO' : 'LIMITATIONS & NOT AUTOMATED'}
              </span>
              {profile.limitationsAndNotAutomated.length > 0 ? (
                <ul className="ds-rc-list">
                  {profile.limitationsAndNotAutomated.map((item, idx) => (
                    <li key={idx}>{resolveLocalizedText(item, readingLanguage)}</li>
                  ))}
                </ul>
              ) : (
                <p className="ds-rc-empty">
                  {isPt
                    ? 'Nenhuma lacuna operacional crítica sinalizada na análise estática.'
                    : 'No critical operational gaps flagged by static inspection.'}
                </p>
              )}
            </div>
          </div>

          {profile.risksAndDomainCautions.length > 0 && (
            <div className="ds-rc-cautions">
              {profile.risksAndDomainCautions.map((caution, idx) => (
                <div
                  key={idx}
                  className={`ds-rc-caution ${caution.severity === 'caution' ? 'is-warning' : 'is-info'}`}
                >
                  <strong>
                    {caution.severity === 'caution'
                      ? isPt
                        ? 'Atenção prática: '
                        : 'Practical caution: '
                      : isPt
                        ? 'Nota de segurança: '
                        : 'Security note: '}
                  </strong>
                  <span>{resolveLocalizedText(caution.message, readingLanguage)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
