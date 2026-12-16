import { marked, type Token, type Tokens } from 'marked';
import type { PageBlock } from '../types/notebook';

let blockCounter = 0;

function nextId(prefix: string): string {
  blockCounter += 1;
  return `${prefix}-${blockCounter}`;
}

export function resetBlockIdCounter(): void {
  blockCounter = 0;
}

function stripInlineTokens(text: string): string {
  return text.trim();
}

function collectTokens(tokens: Token[], out: PageBlock[]): void {
  for (const token of tokens) {
    switch (token.type) {
      case 'heading': {
        const heading = token as Tokens.Heading;
        const level = Math.min(Math.max(heading.depth, 1), 4) as 1 | 2 | 3 | 4;
        out.push({
          id: nextId('h'),
          type: 'heading',
          level,
          text: stripInlineTokens(heading.text),
        });
        break;
      }
      case 'paragraph': {
        const para = token as Tokens.Paragraph;
        const text = stripInlineTokens(para.text);
        if (text) {
          out.push({
            id: nextId('p'),
            type: 'paragraph',
            text,
          });
        }
        break;
      }
      case 'list': {
        const list = token as Tokens.List;
        const start = typeof list.start === 'number' ? list.start : 1;
        list.items.forEach((item, idx) => {
          const text = stripInlineTokens(item.text);
          if (text) {
            out.push({
              id: nextId('li'),
              type: 'list-item',
              ordered: list.ordered,
              index: start + idx,
              text,
            });
          }
        });
        break;
      }
      case 'blockquote': {
        const quote = token as Tokens.Blockquote;
        const text = stripInlineTokens(quote.text);
        if (text) {
          out.push({
            id: nextId('bq'),
            type: 'blockquote',
            text,
          });
        }
        break;
      }
      case 'code': {
        const code = token as Tokens.Code;
        out.push({
          id: nextId('code'),
          type: 'code',
          lang: code.lang ?? '',
          text: code.text,
        });
        break;
      }
      case 'hr': {
        out.push({ id: nextId('hr'), type: 'hr' });
        break;
      }
      case 'space':
        break;
      default: {
        if ('raw' in token && typeof token.raw === 'string' && token.raw.trim()) {
          out.push({
            id: nextId('raw'),
            type: 'paragraph',
            text: token.raw.trim(),
          });
        }
      }
    }
  }
}

export function parseMarkdownToBlocks(markdown: string): PageBlock[] {
  const normalized = markdown.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const tokens = marked.lexer(normalized);
  const blocks: PageBlock[] = [];
  collectTokens(tokens, blocks);
  return blocks;
}

/**
 * Splits an oversized block into two smaller halves so it can flow across pages
 * without ever causing internal scroll. Returns null if the block cannot be split further.
 */
export function splitBlockInHalf(block: PageBlock): [PageBlock, PageBlock] | null {
  if (block.type === 'hr') return null;

  if (block.type === 'code') {
    const lines = block.text.split('\n');
    if (lines.length <= 1) return null;
    const mid = Math.ceil(lines.length / 2);
    return [
      { ...block, id: `${block.id}-a`, text: lines.slice(0, mid).join('\n') },
      { ...block, id: `${block.id}-b`, text: lines.slice(mid).join('\n') },
    ];
  }

  const text = block.text.trim();
  const words = text.split(/\s+/);
  if (words.length <= 4) return null;

  // Prefer splitting near a sentence boundary close to the middle
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  if (sentences && sentences.length >= 2) {
    const midChar = text.length / 2;
    let acc = 0;
    let splitIdx = 1;
    let bestDist = Infinity;
    for (let i = 0; i < sentences.length - 1; i++) {
      acc += sentences[i].length;
      const dist = Math.abs(acc - midChar);
      if (dist < bestDist) {
        bestDist = dist;
        splitIdx = i + 1;
      }
    }
    const left = sentences.slice(0, splitIdx).join('').trim();
    const right = sentences.slice(splitIdx).join('').trim();
    if (left && right) {
      return [
        { ...block, id: `${block.id}-a`, text: left },
        { ...block, id: `${block.id}-b`, text: right },
      ];
    }
  }

  const midWord = Math.ceil(words.length / 2);
  return [
    { ...block, id: `${block.id}-a`, text: words.slice(0, midWord).join(' ') },
    { ...block, id: `${block.id}-b`, text: words.slice(midWord).join(' ') },
  ];
}
