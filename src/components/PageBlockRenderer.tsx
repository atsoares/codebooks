import { Fragment, type ReactNode } from 'react';
import type { PageBlock } from '../types/notebook';

/**
 * Safely renders inline Markdown (**bold**, *italic*, `code`) as React nodes
 * without ever using dangerouslySetInnerHTML.
 */
function renderInlineMarkdown(text: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="md-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function PageBlockRenderer({ block }: { block: PageBlock }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4';
      return <Tag className={`md-h${block.level}`}>{renderInlineMarkdown(block.text)}</Tag>;
    }
    case 'paragraph':
      return <p className="md-p">{renderInlineMarkdown(block.text)}</p>;
    case 'list-item':
      return (
        <div className="md-list-item">
          <span className="md-list-marker">
            {block.ordered ? `${block.index}.` : '•'}
          </span>
          <span>{renderInlineMarkdown(block.text)}</span>
        </div>
      );
    case 'blockquote':
      return <blockquote className="md-blockquote">{renderInlineMarkdown(block.text)}</blockquote>;
    case 'code':
      return (
        <pre className="md-code">
          <code>{block.text}</code>
        </pre>
      );
    case 'hr':
      return <hr className="md-hr" />;
  }
}
