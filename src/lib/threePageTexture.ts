import * as THREE from 'three';
import type { CoverTheme, NotebookPageData } from '../types/notebook';

/**
 * Generates a subtle procedural bookcloth / Moleskine pebbled-leather bump texture.
 */
export function createBookclothBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Deterministic woven linen + fine leather micro-grain
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const weave = ((x + y) % 4 === 0 ? 10 : -6) + (rand() - 0.5) * 26;
        const v = Math.max(0, Math.min(255, Math.round(128 + weave)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders the front hardcover surface with exact cover color, spine crease groove,
 * and debossed Brainstorm Engineer Journal typography.
 */
export function createCoverFrontTexture(theme: CoverTheme): THREE.CanvasTexture {
  const w = 768;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base hardcover color
    ctx.fillStyle = theme.base;
    ctx.fillRect(0, 0, w, h);

    // Subtle 45-degree linen weave matching .closed-book-cover in notebook.css
    ctx.strokeStyle = 'rgba(255,255,255,0.022)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += 6) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h, h);
    }
    ctx.stroke();

    // Subtle warm studio highlight gradient matching CSS radial-gradient
    const grad = ctx.createRadialGradient(w * 0.25, h * 0.2, 20, w * 0.25, h * 0.2, w * 0.72);
    grad.addColorStop(0, 'rgba(255,255,255,0.07)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Left spine crease groove
    const spineGrad = ctx.createLinearGradient(0, 0, 54, 0);
    spineGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
    spineGrad.addColorStop(0.55, 'rgba(0,0,0,0.12)');
    spineGrad.addColorStop(0.7, 'rgba(0,0,0,0.38)');
    spineGrad.addColorStop(0.78, 'rgba(255,255,255,0.12)');
    spineGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, 54, h);

    // Typography matching ClosedCover.tsx (single-line title, identical proportions)
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.62;
    ctx.font = '500 18px "IBM Plex Mono", Consolas, monospace';
    ctx.fillText('BRAINSTORM-ENGINEER-JOURNAL', 88, 108);

    // Debossed title shadow + text on one clean line
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#000000';
    ctx.font = '500 44px "Newsreader", Georgia, serif';
    ctx.fillText('Brainstorm Engineer Journal', 88, 168);

    ctx.globalAlpha = 0.96;
    ctx.fillStyle = theme.text;
    ctx.fillText('Brainstorm Engineer Journal', 88, 170);

    ctx.globalAlpha = 0.72;
    ctx.font = '400 26px "Patrick Hand", Georgia, serif';
    ctx.fillText('learning how to learn', 88, 224);

    ctx.globalAlpha = 0.65;
    ctx.font = '400 18px "IBM Plex Mono", Consolas, monospace';
    ctx.fillText('caderno quadriculado', 88, h - 72);
    const hintText = 'abrir caderno →';
    const hintX = w - 266;
    ctx.fillText(hintText, hintX, h - 72);
    const hintW = ctx.measureText(hintText).width;
    ctx.save();
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(hintX, h - 64);
    ctx.lineTo(hintX + hintW, h - 64);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic stacked-paper edge lines for the 3D thickness of the page block.
 */
export function createPageEdgeTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#ece2ce';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? '#d8ccb4' : '#f4ecdc';
      ctx.fillRect(x, 0, 1.5, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function cleanInlineMarkers(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\*([^*]+)\*/g, '$1');
}

/**
 * Renders an actual NotebookPageData (cream paper, fine grid, spine shading,
 * and real written Markdown text) onto a high-DPI CanvasTexture for WebGL.
 */
export function createNotebookPageTexture(
  page: NotebookPageData | null,
  side: 'left' | 'right'
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1366;
  const scale = w / 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.scale(scale, scale);
    const lw = 768;
    const lh = 1024;

    // Warm cream paper
    ctx.fillStyle = '#f5eee0';
    ctx.fillRect(0, 0, lw, lh);

    // Crisp hairline grid matching CSS --paper-grid-line (subtle and uniform)
    const grid = 34;
    ctx.strokeStyle = 'rgba(138, 124, 102, 0.17)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let x = 16; x < lw; x += grid) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, lh);
    }
    for (let y = 16; y < lh; y += grid) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(lw, y + 0.5);
    }
    ctx.stroke();

    // Realistic spine gutter shading
    const gutter =
      side === 'left'
        ? ctx.createLinearGradient(lw - 58, 0, lw, 0)
        : ctx.createLinearGradient(0, 0, 58, 0);
    if (side === 'left') {
      gutter.addColorStop(0, 'rgba(56, 43, 26, 0)');
      gutter.addColorStop(1, 'rgba(56, 43, 26, 0.24)');
      ctx.fillStyle = gutter;
      ctx.fillRect(lw - 58, 0, 58, lh);
    } else {
      gutter.addColorStop(0, 'rgba(56, 43, 26, 0.24)');
      gutter.addColorStop(1, 'rgba(56, 43, 26, 0)');
      ctx.fillStyle = gutter;
      ctx.fillRect(0, 0, 58, lh);
    }

    const padLeft = side === 'right' ? 56 : 48;
    const padRight = side === 'left' ? 56 : 48;
    const maxTextWidth = lw - padLeft - padRight;

    // Header
    ctx.strokeStyle = 'rgba(138, 124, 102, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padLeft, 72);
    ctx.lineTo(lw - padRight, 72);
    ctx.stroke();

    if (page) {
      ctx.font = '500 17px "IBM Plex Mono", Consolas, monospace';
      ctx.fillStyle = '#7c3531';
      ctx.fillText(`${page.section}/`, padLeft, 58);

      if (page.filename) {
        ctx.fillStyle = '#7a7367';
        const fname = page.filename.length > 48 ? `${page.filename.slice(0, 47)}…` : page.filename;
        const fw = ctx.measureText(fname).width;
        ctx.fillText(fname, lw - padRight - fw, 58);
      }

      // Render real Markdown blocks
      let y = 112;
      const bottomLimit = lh - 76;

      for (const block of page.blocks) {
        if (y > bottomLimit) break;

        if (block.type === 'heading') {
          const isH1 = block.level === 1;
          ctx.font = isH1
            ? '600 31px "Newsreader", Georgia, serif'
            : '600 25px "Newsreader", Georgia, serif';
          ctx.fillStyle = isH1 ? '#22201d' : '#7c3531';
          const lines = wrapLines(ctx, cleanInlineMarkers(block.text), maxTextWidth);
          for (const line of lines) {
            if (y > bottomLimit) break;
            ctx.fillText(line, padLeft, y);
            y += isH1 ? 39 : 33;
          }
          y += 8;
        } else if (block.type === 'list-item') {
          ctx.font = '400 22px "Newsreader", Georgia, serif';
          ctx.fillStyle = '#7c3531';
          const marker = block.ordered ? `${block.index}.` : '•';
          ctx.fillText(marker, padLeft + 2, y);

          ctx.fillStyle = '#22201d';
          const lines = wrapLines(ctx, cleanInlineMarkers(block.text), maxTextWidth - 26);
          for (const line of lines) {
            if (y > bottomLimit) break;
            ctx.fillText(line, padLeft + 26, y);
            y += 31;
          }
          y += 4;
        } else if (block.type === 'blockquote') {
          ctx.font = '400 23px "Patrick Hand", Georgia, serif';
          ctx.fillStyle = '#4a463f';
          const lines = wrapLines(ctx, cleanInlineMarkers(block.text), maxTextWidth - 24);
          const blockH = lines.length * 30 + 12;
          ctx.fillStyle = 'rgba(124, 53, 49, 0.1)';
          ctx.fillRect(padLeft, y - 22, maxTextWidth, blockH);
          ctx.fillStyle = '#7c3531';
          ctx.fillRect(padLeft, y - 22, 4, blockH);
          ctx.fillStyle = '#4a463f';
          for (const line of lines) {
            if (y > bottomLimit) break;
            ctx.fillText(line, padLeft + 16, y);
            y += 30;
          }
          y += 10;
        } else if (block.type === 'code') {
          ctx.font = '400 18px "IBM Plex Mono", Consolas, monospace';
          const rawLines = block.text.split('\n').slice(0, 8);
          const boxH = rawLines.length * 25 + 16;
          ctx.fillStyle = 'rgba(54, 45, 34, 0.06)';
          ctx.fillRect(padLeft, y - 18, maxTextWidth, boxH);
          ctx.fillStyle = '#4a463f';
          for (const line of rawLines) {
            if (y > bottomLimit) break;
            ctx.fillText(line.slice(0, 56), padLeft + 12, y);
            y += 25;
          }
          y += 12;
        } else if (block.type === 'paragraph') {
          ctx.font = '400 22px "Newsreader", Georgia, serif';
          ctx.fillStyle = '#22201d';
          const lines = wrapLines(ctx, cleanInlineMarkers(block.text), maxTextWidth);
          for (const line of lines) {
            if (y > bottomLimit) break;
            ctx.fillText(line, padLeft, y);
            y += 32;
          }
          y += 8;
        } else if (block.type === 'hr') {
          ctx.strokeStyle = 'rgba(138, 124, 102, 0.45)';
          ctx.beginPath();
          ctx.moveTo(padLeft, y - 8);
          ctx.lineTo(lw - padRight, y - 8);
          ctx.stroke();
          y += 16;
        }
      }

      // Footer continuation marker + page number (matches SheetMarkup 1:1)
      ctx.font = '400 17px "IBM Plex Mono", Consolas, monospace';
      ctx.fillStyle = '#7a7367';
      if (page.isContinuation) {
        ctx.fillText('cont.', padLeft, lh - 34);
      }
      const numStr = String(page.pageNumber);
      const nw = ctx.measureText(numStr).width;
      ctx.fillText(numStr, lw - padRight - nw, lh - 34);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
