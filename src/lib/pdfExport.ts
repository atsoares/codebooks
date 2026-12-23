import { jsPDF } from 'jspdf';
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

/**
 * Normalizes rare Unicode punctuation/arrows into Latin-1-safe equivalents for jsPDF's built-in
 * serif/sans fonts while preserving all Portuguese accented characters (á, é, í, ó, ú, ã, õ, ç, etc.).
 */
function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2197/g, '->')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2713/g, '[ok]')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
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
      .filter((ev) => Boolean(ev.url && /^https?:\/\//i.test(ev.url.trim())))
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
 * Self-contained HTML representation preserved for testing & fallback inspection.
 */
export function buildPrintableBookHtml(
  book: StoryBook,
  options: ClientPdfExportOptions = {}
): string {
  const perspective = options.perspective ?? 'developer';
  const lang = options.readingLanguage ?? 'en';
  const isPt = lang === 'pt-BR';
  const redactPrivateUrls = book.isRedactedShare
    ? true
    : Boolean(options.redactPrivateUrls ?? book.isPrivate);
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
</head>
<body>
  ${watermarkText ? `<div class="pdf-watermark">${escapeHtml(watermarkText)}</div>` : ''}
  <header class="pdf-cover">
    <div class="pdf-eyebrow">${escapeHtml(book.owner)}/${escapeHtml(book.repo)} · ${escapeHtml(book.period)}</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    ${watermarkText ? `<p>${escapeHtml(watermarkText)}</p>` : ''}
    ${redactPrivateUrls ? `<p>${isPt ? 'Links privados redactados · Gerado 100% no navegador' : 'Private links redacted · Generated 100% client-side'}</p>` : ''}
  </header>
  ${pagesHtml}
</body>
</html>`;
}

/**
 * Proposal C — Kindle / E-Book Minimal Flow Client-Side PDF Generator.
 * Builds a real downloadable `.pdf` 100% in browser memory (zero server storage, no `window.print()`).
 */
export function buildClientPdfDocument(
  book: StoryBook,
  options: ClientPdfExportOptions = {}
): jsPDF {
  const perspective = options.perspective ?? 'developer';
  const lang = options.readingLanguage ?? 'en';
  const isPt = lang === 'pt-BR';
  const redactPrivateUrls = book.isRedactedShare
    ? true
    : Boolean(options.redactPrivateUrls ?? book.isPrivate);
  const watermarkText = options.watermarkText?.trim()
    ? sanitizePdfText(options.watermarkText)
    : '';
  const edition = book.editions[perspective];

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 27;
  const contentW = pageW - marginX * 2; // 156mm comfortable Kindle measure
  const topY = 26;
  const bottomLimitY = pageH - 26;

  // Proposal C Warm Paper Palette (#FBF7EE, #1F1B16, #8C7A5B, #C5A265, #E6DEC8)
  const paintPaperBackground = () => {
    doc.setFillColor(251, 247, 238);
    doc.rect(0, 0, pageW, pageH, 'F');
    if (watermarkText) {
      doc.setTextColor(196, 175, 148);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(watermarkText, pageW / 2, 13, { align: 'center' });
    }
  };

  let cursorY = topY;

  const newPage = () => {
    doc.addPage();
    paintPaperBackground();
    cursorY = topY;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimitY) {
      newPage();
    }
  };

  const writeParagraph = (
    raw: string,
    opts?: { fontSize?: number; lineHeight?: number; italic?: boolean; color?: [number, number, number] }
  ) => {
    const text = sanitizePdfText(raw);
    if (!text) return;
    const fontSize = opts?.fontSize ?? 11.5;
    const lineHeight = opts?.lineHeight ?? 6.2;
    doc.setFont('times', opts?.italic ? 'italic' : 'normal');
    doc.setFontSize(fontSize);
    const [r, g, b] = opts?.color ?? [38, 33, 27];
    doc.setTextColor(r, g, b);
    const lines = doc.splitTextToSize(text, contentW) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, marginX, cursorY);
      cursorY += lineHeight;
    }
    cursorY += 2.6;
  };

  const writeQuoteBlock = (raw: string, attribution?: string) => {
    const text = sanitizePdfText(raw);
    if (!text) return;
    doc.setFont('times', 'italic');
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(`"${text}"`, contentW - 10) as string[];
    const blockH = lines.length * 6.4 + (attribution ? 7 : 2);
    ensureSpace(blockH + 4);
    const startY = cursorY - 3;
    doc.setDrawColor(197, 162, 101); // #C5A265 antique gold border
    doc.setLineWidth(0.75);
    doc.line(marginX + 1, startY, marginX + 1, startY + blockH);

    doc.setTextColor(62, 53, 42);
    for (const line of lines) {
      doc.text(line, marginX + 7, cursorY);
      cursorY += 6.4;
    }
    if (attribution) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(140, 122, 91);
      doc.text(sanitizePdfText(attribution).toUpperCase(), marginX + 7, cursorY + 1);
      cursorY += 6;
    }
    cursorY += 3;
  };

  // --- Page 1: Calm Minimal E-Book Title Page ---
  paintPaperBackground();
  const bookTitle = sanitizePdfText(resolveLocalizedText(book.title, lang));
  const bookSubtitle = sanitizePdfText(resolveLocalizedText(book.subtitle, lang));
  const bookDesc = sanitizePdfText(resolveLocalizedText(book.description, lang));

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(140, 122, 91);
  doc.text(`${book.owner.toUpperCase()} / ${book.repo.toUpperCase()}  |  ${book.period}`, pageW / 2, 76, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(24, 20, 15);
  const titleLines = doc.splitTextToSize(bookTitle, contentW) as string[];
  let titleY = 96;
  for (const tl of titleLines) {
    doc.text(tl, pageW / 2, titleY, { align: 'center' });
    titleY += 12;
  }

  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(96, 84, 68);
  const subLines = doc.splitTextToSize(bookSubtitle, contentW - 12) as string[];
  let subY = titleY + 4;
  for (const sl of subLines) {
    doc.text(sl, pageW / 2, subY, { align: 'center' });
    subY += 6.8;
  }

  doc.setDrawColor(197, 162, 101);
  doc.setLineWidth(0.5);
  doc.line(pageW / 2 - 24, subY + 8, pageW / 2 + 24, subY + 8);

  if (bookDesc) {
    cursorY = subY + 22;
    writeParagraph(bookDesc, { fontSize: 11, lineHeight: 6, color: [62, 53, 42] });
  }

  if (book.authorEdition?.foreword) {
    cursorY += 4;
    writeQuoteBlock(
      book.authorEdition.foreword,
      book.authorEdition.verifiedBy
        ? `${isPt ? 'PREFACIO DO AUTOR' : 'AUTHOR FOREWORD'} | ${book.authorEdition.verifiedBy}`
        : isPt
          ? 'PREFACIO DO AUTOR'
          : 'AUTHOR FOREWORD'
    );
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(140, 122, 91);
  if (redactPrivateUrls) {
    doc.text(
      isPt
        ? 'Codebooks | Links privados redactados | PDF gerado localmente'
        : 'Codebooks | Private links redacted | Generated client-side',
      pageW / 2,
      pageH - 22,
      { align: 'center' }
    );
  } else {
    const coverLinkLabel = `codebooks.dev/book/${book.owner}/${book.repo}`;
    const coverLinkUrl = `https://codebooks.dev/book/${encodeURIComponent(book.owner)}/${encodeURIComponent(book.repo)}`;
    const linkW = doc.getTextWidth(coverLinkLabel);
    doc.setTextColor(37, 99, 235);
    doc.textWithLink(coverLinkLabel, (pageW - linkW) / 2, pageH - 22, { url: coverLinkUrl });
  }

  // --- Content Pages (Continuous Kindle Flow; new page on each chapter opening) ---
  const contentPages = edition.pages.filter((p) => p.layout !== 'table-of-contents');
  newPage();

  for (let i = 0; i < contentPages.length; i++) {
    const page = contentPages[i]!;
    if (page.layout === 'chapter-opening' && cursorY > topY + 12) {
      newPage();
    }

    const eyebrow = page.eyebrow ? sanitizePdfText(resolveLocalizedText(page.eyebrow, lang)) : '';
    const headline = sanitizePdfText(resolveLocalizedText(page.headline, lang));
    const lead = page.lead ? sanitizePdfText(resolveLocalizedText(page.lead, lang)) : '';

    if (page.layout === 'chapter-opening') {
      ensureSpace(34);
      if (eyebrow) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(140, 122, 91);
        doc.text(eyebrow.toUpperCase(), pageW / 2, cursorY, { align: 'center' });
        cursorY += 8;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(24, 20, 15);
      const hLines = doc.splitTextToSize(headline, contentW) as string[];
      for (const hl of hLines) {
        ensureSpace(9);
        doc.text(hl, pageW / 2, cursorY, { align: 'center' });
        cursorY += 9;
      }
      doc.setDrawColor(230, 222, 200);
      doc.setLineWidth(0.35);
      doc.line(marginX, cursorY + 2, pageW - marginX, cursorY + 2);
      cursorY += 10;
      if (lead) {
        writeParagraph(lead, { italic: true, fontSize: 12, lineHeight: 6.4, color: [88, 76, 62] });
      }
    } else {
      ensureSpace(20);
      if (eyebrow) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(140, 122, 91);
        doc.text(eyebrow.toUpperCase(), marginX, cursorY);
        cursorY += 5.5;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(24, 20, 15);
      const hLines = doc.splitTextToSize(headline, contentW) as string[];
      for (const hl of hLines) {
        ensureSpace(7);
        doc.text(hl, marginX, cursorY);
        cursorY += 7;
      }
      cursorY += 2;
      if (lead) {
        writeParagraph(lead, { italic: true, fontSize: 11.5, lineHeight: 6, color: [88, 76, 62] });
      }
    }

    for (const para of page.body ?? []) {
      writeParagraph(resolveLocalizedText(para, lang));
    }

    for (const callout of page.editorialCallouts ?? []) {
      writeQuoteBlock(
        resolveLocalizedText(callout.body, lang),
        resolveLocalizedText(callout.title, lang)
      );
    }

    if (page.decision) {
      writeQuoteBlock(
        resolveLocalizedText(page.decision.question, lang),
        isPt ? 'QUESTAO / PROPOSTA' : 'QUESTION / PROPOSAL'
      );
      writeParagraph(resolveLocalizedText(page.decision.context, lang));
      for (const alt of page.decision.alternatives) {
        writeParagraph(`- ${resolveLocalizedText(alt, lang)}`, { fontSize: 10.8, lineHeight: 5.8 });
      }
      writeQuoteBlock(
        resolveLocalizedText(page.decision.outcome, lang),
        isPt ? 'DECISAO REGISTRADA' : 'RECORDED OUTCOME'
      );
    }

    if (page.evolution) {
      writeParagraph(
        `${resolveLocalizedText(page.evolution.beforeLabel, lang)}: ${resolveLocalizedText(page.evolution.beforeText, lang)}`
      );
      writeParagraph(
        `${resolveLocalizedText(page.evolution.afterLabel, lang)}: ${resolveLocalizedText(page.evolution.afterText, lang)}`
      );
      if (page.evolution.whyItChanged) {
        writeQuoteBlock(resolveLocalizedText(page.evolution.whyItChanged, lang));
      }
    }

    if (page.timelineEvents?.length) {
      for (const ev of page.timelineEvents) {
        writeParagraph(
          `${ev.date} - ${resolveLocalizedText(ev.title, lang)}: ${resolveLocalizedText(ev.detail, lang)}`,
          { fontSize: 10.8, lineHeight: 5.8 }
        );
      }
    }

    if (page.codeSnippet) {
      const snippetCode =
        (lang ? page.codeSnippet.codeTranslations?.[lang] : undefined) ?? page.codeSnippet.code;
      const lines = snippetCode.split('\n').map((l) => sanitizePdfText(l)).filter(Boolean);
      if (lines.length > 0) {
        ensureSpace(lines.length * 5.2 + 12);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(140, 122, 91);
        doc.text(
          sanitizePdfText(resolveLocalizedText(page.codeSnippet.caption, lang)).toUpperCase(),
          marginX,
          cursorY
        );
        cursorY += 5;
        doc.setFont('courier', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(48, 42, 35);
        for (const l of lines) {
          const wrapped = doc.splitTextToSize(l, contentW - 4) as string[];
          for (const wl of wrapped) {
            ensureSpace(5);
            doc.text(wl, marginX + 2, cursorY);
            cursorY += 5;
          }
        }
        cursorY += 3;
      }
    }

    if (page.referenceIndex?.length) {
      for (let rIdx = 0; rIdx < page.referenceIndex.length; rIdx++) {
        const ref = page.referenceIndex[rIdx]!;
        const refLabel = sanitizePdfText(`${rIdx + 1}. ${ref.label}${ref.date ? ` (${ref.date})` : ''}`);
        ensureSpace(5.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        if (!redactPrivateUrls && ref.url) {
          doc.setTextColor(37, 99, 235);
          doc.textWithLink(refLabel, marginX, cursorY, { url: ref.url });
        } else {
          doc.setTextColor(62, 53, 42);
          doc.text(refLabel, marginX, cursorY);
        }
        cursorY += 5.5;
      }
      cursorY += 3;
    }

    if (page.evidence.length > 0) {
      const items = page.evidence.slice(0, 4);
      ensureSpace(8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const prefix = redactPrivateUrls
        ? isPt
          ? 'Referencias (URLs redactadas): '
          : 'References (URLs redacted): '
        : isPt
          ? 'Fontes: '
          : 'Sources: ';

      if (redactPrivateUrls) {
        const labels = items.map((e) => sanitizePdfText(e.label)).join(' | ');
        doc.setTextColor(140, 122, 91);
        const evLines = doc.splitTextToSize(`${prefix}${labels}`, contentW) as string[];
        for (const el of evLines) {
          ensureSpace(4.6);
          doc.text(el, marginX, cursorY);
          cursorY += 4.6;
        }
      } else {
        let xCursor = marginX;
        doc.setTextColor(140, 122, 91);
        doc.text(prefix, xCursor, cursorY);
        xCursor += doc.getTextWidth(prefix);

        for (let eIdx = 0; eIdx < items.length; eIdx++) {
          const ev = items[eIdx]!;
          const label = sanitizePdfText(ev.label);
          const sep = eIdx < items.length - 1 ? '  |  ' : '';
          const itemW = doc.getTextWidth(label + sep);
          if (xCursor + itemW > pageW - marginX && xCursor > marginX) {
            cursorY += 4.8;
            ensureSpace(5);
            xCursor = marginX;
          }
          if (ev.url) {
            doc.setTextColor(37, 99, 235);
            doc.textWithLink(label, xCursor, cursorY, { url: ev.url });
            const labelW = doc.getTextWidth(label);
            doc.setDrawColor(147, 197, 253);
            doc.setLineWidth(0.18);
            doc.line(xCursor, cursorY + 0.8, xCursor + labelW, cursorY + 0.8);
            xCursor += labelW;
          } else {
            doc.setTextColor(140, 122, 91);
            doc.text(label, xCursor, cursorY);
            xCursor += doc.getTextWidth(label);
          }
          if (sep) {
            doc.setTextColor(168, 152, 126);
            doc.text(sep, xCursor, cursorY);
            xCursor += doc.getTextWidth(sep);
          }
        }
        cursorY += 5.5;
      }
      cursorY += 3;
    }
  }

  // --- Stamp Proposal C Minimal Running Footers on every page after the Cover ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    const pct = Math.round(((p - 1) / Math.max(1, totalPages - 1)) * 100);
    doc.setDrawColor(234, 226, 206);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageH - 18, pageW - marginX, pageH - 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(140, 122, 91);
    doc.text(bookTitle.slice(0, 60), marginX, pageH - 12);
    doc.text(`${p - 1}  |  ${pct}%`, pageW - marginX, pageH - 12, { align: 'right' });
  }

  return doc;
}

export function exportBookAsClientPdf(
  book: StoryBook,
  options: ClientPdfExportOptions = {}
): { ok: boolean; error?: string } {
  const policy = canExportBookAsPdf(book);
  if (!policy.allowed) {
    return { ok: false, error: policy.reason };
  }
  try {
    const doc = buildClientPdfDocument(book, options);
    const langTag = options.readingLanguage === 'pt-BR' ? 'pt-BR' : 'en';
    const safeSlug = `${book.owner}-${book.repo}`.replace(/[^a-zA-Z0-9._-]+/g, '-');
    doc.save(`${safeSlug}-${langTag}.pdf`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : options.readingLanguage === 'pt-BR'
            ? 'Não foi possível gerar o PDF localmente.'
            : 'Unable to generate PDF locally.',
    };
  }
}
