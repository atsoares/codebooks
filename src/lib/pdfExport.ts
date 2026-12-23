import {
  resolveLocalizedText,
  type ReadingPerspective,
  type StoryBook,
  type StoryPage,
} from '../types/storybook';

export interface ClientPdfExportOptions {
  perspective?: ReadingPerspective;
  readingLanguage?: string;
  /** Strips all repository, PR, issue, commit, and file URLs from the generated PDF. */
  redactPrivateUrls?: boolean;
  /** Optional forensic watermark stamped on every printed page. */
  watermarkText?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function canExportBookAsPdf(book: StoryBook): { allowed: boolean; reason?: string } {
  if (book.authorEdition?.allowPdfExport === false) {
    return {
      allowed: false,
      reason: 'PDF export is disabled by this repository’s .storybook.json policy (allowPdfExport: false).',
    };
  }
  return { allowed: true };
}

function renderPrintablePageHtml(
  page: StoryPage,
  lang: string | undefined,
  redactPrivateUrls: boolean
): string {
  const isPt = lang === 'pt-BR';
  const parts: string[] = [];
  const eyebrow = page.eyebrow ? escapeHtml(resolveLocalizedText(page.eyebrow, lang)) : '';
  const headline = escapeHtml(resolveLocalizedText(page.headline, lang));
  const lead = page.lead ? escapeHtml(resolveLocalizedText(page.lead, lang)) : '';

  parts.push(`<section class="pdf-page">`);
  if (eyebrow) {
    parts.push(`<div class="pdf-eyebrow">${eyebrow}</div>`);
  }
  parts.push(`<h2 class="pdf-heading">${headline}</h2>`);
  if (lead) {
    parts.push(`<p class="pdf-lead">${lead}</p>`);
  }

  if (page.body?.length) {
    for (const para of page.body) {
      parts.push(`<p class="pdf-body">${escapeHtml(resolveLocalizedText(para, lang))}</p>`);
    }
  }

  if (page.timelineEvents?.length) {
    parts.push('<ul class="pdf-list">');
    for (const ev of page.timelineEvents) {
      parts.push(
        `<li><strong>${escapeHtml(ev.date)} — ${escapeHtml(resolveLocalizedText(ev.title, lang))}:</strong> ${escapeHtml(resolveLocalizedText(ev.detail, lang))}</li>`
      );
    }
    parts.push('</ul>');
  }

  if (page.decision) {
    parts.push('<div class="pdf-box">');
    parts.push(
      `<p><strong>${isPt ? 'Questão / Proposta' : 'Question / Proposal'}:</strong> ${escapeHtml(resolveLocalizedText(page.decision.question, lang))}</p>`
    );
    parts.push(
      `<p><strong>${isPt ? 'Contexto' : 'Context'}:</strong> ${escapeHtml(resolveLocalizedText(page.decision.context, lang))}</p>`
    );
    parts.push(
      `<p><strong>${isPt ? 'Decisão Registrada' : 'Recorded Outcome'}:</strong> ${escapeHtml(resolveLocalizedText(page.decision.outcome, lang))}</p>`
    );
    parts.push('</div>');
  }

  if (page.evolution) {
    parts.push('<div class="pdf-box">');
    parts.push(
      `<p><strong>${escapeHtml(resolveLocalizedText(page.evolution.beforeLabel, lang))}:</strong> ${escapeHtml(resolveLocalizedText(page.evolution.beforeText, lang))}</p>`
    );
    parts.push(
      `<p><strong>${escapeHtml(resolveLocalizedText(page.evolution.afterLabel, lang))}:</strong> ${escapeHtml(resolveLocalizedText(page.evolution.afterText, lang))}</p>`
    );
    parts.push('</div>');
  }

  if (page.codeSnippet) {
    const snippetCode =
      (lang ? page.codeSnippet.codeTranslations?.[lang] : undefined) ?? page.codeSnippet.code;
    parts.push(
      `<pre class="pdf-code"><code>${escapeHtml(snippetCode)}</code></pre>`
    );
  }

  if (page.evidence.length > 0 && !redactPrivateUrls) {
    const links = page.evidence
      .filter((ev) => Boolean(ev.url))
      .map((ev) => `<a href="${escapeHtml(ev.url)}">${escapeHtml(ev.label)}</a>`)
      .join(' · ');
    if (links) {
      parts.push(`<div class="pdf-sources">${isPt ? 'Fontes' : 'Sources'}: ${links}</div>`);
    }
  } else if (page.evidence.length > 0 && redactPrivateUrls) {
    const labels = page.evidence.map((ev) => escapeHtml(ev.label)).join(' · ');
    parts.push(
      `<div class="pdf-sources">${isPt ? 'Referências (URLs privadas redactadas)' : 'References (private URLs redacted)'}: ${labels}</div>`
    );
  }

  parts.push(`<div class="pdf-page-num">${page.pageNumber}</div>`);
  parts.push('</section>');
  return parts.join('\n');
}

/**
 * Builds a self-contained, 100% client-side printable HTML document for PDF export.
 * Enforces private URL redaction and optional forensic watermarks with zero server storage.
 */
export function buildPrintableBookHtml(
  book: StoryBook,
  options: ClientPdfExportOptions = {}
): string {
  const perspective = options.perspective ?? 'developer';
  const lang = options.readingLanguage ?? 'en';
  const isPt = lang === 'pt-BR';
  const redactPrivateUrls = Boolean(
    options.redactPrivateUrls ?? (book.isPrivate || book.isRedactedShare)
  );
  const watermarkText = options.watermarkText?.trim() || '';
  const edition = book.editions[perspective];

  const title = escapeHtml(resolveLocalizedText(book.title, lang));
  const subtitle = escapeHtml(resolveLocalizedText(book.subtitle, lang));
  const pagesHtml = edition.pages
    .map((p) => renderPrintablePageHtml(p, lang, redactPrivateUrls))
    .join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: A4; margin: 22mm 20mm; }
    body { font-family: Georgia, "Times New Roman", serif; color: #1f1a14; background: #ffffff; line-height: 1.6; max-width: 760px; margin: 0 auto; padding: 24px; }
    .pdf-cover { border-bottom: 2px solid #1f342d; padding-bottom: 20px; margin-bottom: 28px; }
    .pdf-cover h1 { font-size: 32px; margin: 0 0 8px; }
    .pdf-cover p { color: #4a3f33; margin: 0; font-size: 16px; }
    .pdf-watermark { position: fixed; top: 44%; left: 8%; right: 8%; text-align: center; font-family: monospace; font-size: 16px; font-weight: 700; letter-spacing: 0.14em; color: rgba(154, 43, 54, 0.16); transform: rotate(-24deg); pointer-events: none; z-index: 999; }
    .pdf-page { margin-bottom: 28px; padding-bottom: 18px; border-bottom: 1px solid #e6dfd2; page-break-inside: avoid; }
    .pdf-eyebrow { font-family: monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #7d6d5b; margin-bottom: 6px; }
    .pdf-heading { font-size: 22px; margin: 0 0 10px; }
    .pdf-lead { font-size: 15.5px; color: #3e3326; font-style: italic; margin: 0 0 12px; }
    .pdf-body { font-size: 14.5px; margin: 0 0 10px; }
    .pdf-box { background: #faf6ee; border-left: 3px solid #9a5b13; padding: 12px 16px; margin: 12px 0; }
    .pdf-list { padding-left: 20px; font-size: 14px; }
    .pdf-code { background: #f4f1ea; padding: 10px 12px; font-family: monospace; font-size: 12px; overflow-x: auto; }
    .pdf-sources { font-family: monospace; font-size: 11px; color: #5a4d3e; margin-top: 10px; }
    .pdf-page-num { text-align: right; font-family: monospace; font-size: 11px; color: #8c7d6b; margin-top: 8px; }
  </style>
</head>
<body>
  ${watermarkText ? `<div class="pdf-watermark">${escapeHtml(watermarkText)}</div>` : ''}
  <header class="pdf-cover">
    <div class="pdf-eyebrow">${escapeHtml(book.owner)}/${escapeHtml(book.repo)} · ${escapeHtml(book.period)}</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    ${watermarkText ? `<p style="font-family:monospace;font-size:11px;color:#9a2b36;margin-top:10px;">${escapeHtml(watermarkText)}</p>` : ''}
    ${redactPrivateUrls ? `<p style="font-family:monospace;font-size:11px;color:#7d6d5b;margin-top:4px;">${isPt ? 'Links privados redactados · Gerado 100% no navegador' : 'Private links redacted · Generated 100% client-side'}</p>` : ''}
  </header>
  ${pagesHtml}
</body>
</html>`;
}

export function exportBookAsClientPdf(
  book: StoryBook,
  options: ClientPdfExportOptions = {}
): { ok: boolean; error?: string } {
  const policy = canExportBookAsPdf(book);
  if (!policy.allowed) {
    return { ok: false, error: policy.reason };
  }
  const html = buildPrintableBookHtml(book, options);

  // Use a hidden in-page iframe so browser popup blockers NEVER block PDF printing
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const iframeWindow = iframe.contentWindow;
  const iframeDoc = iframeWindow?.document;
  if (!iframeWindow || !iframeDoc) {
    iframe.remove();
    return {
      ok: false,
      error:
        options.readingLanguage === 'pt-BR'
          ? 'Não foi possível preparar a impressão local do PDF neste navegador.'
          : 'Unable to prepare local PDF print preview in this browser.',
    };
  }

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframe.remove();
  };

  iframeWindow.addEventListener('afterprint', cleanup, { once: true });

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  window.setTimeout(() => {
    try {
      iframeWindow.focus();
      iframeWindow.print();
    } finally {
      window.setTimeout(cleanup, 60_000);
    }
  }, 180);

  return { ok: true };
}
