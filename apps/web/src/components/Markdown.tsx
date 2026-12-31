import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import 'katex/dist/katex.min.css';

const CURRENCY = /(^|[^A-Za-z0-9$\\{_^])(R|US|U\.S\.)\$(?=\s?\d)/g;
const BARE_CURRENCY = /(^|[\s(\-−])\$(?=\s\d)/g;

/**
 * Escapa cifrões monetários (R$ 1.000, US$ 5, $ 135) para que o remark-math
 * não os confunda com delimitadores de fórmula LaTeX.
 */
export function escapeCurrency(text: string): string {
  return text.replace(CURRENCY, '$1$2\\$').replace(BARE_CURRENCY, '$1\\$');
}

interface Props {
  children: string | null | undefined;
  inline?: boolean;
  className?: string;
}

function MarkdownImpl({ children, inline, className }: Props) {
  if (!children) return null;
  const Wrapper = inline ? 'span' : 'div';
  return (
    <Wrapper className={`md ${inline ? 'md-inline' : ''} ${className ?? ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }], [rehypeHighlight, { detect: false }]]}
        components={{
          ...(inline ? { p: ({ children: c }) => <span>{c}</span> } : {}),
          a: ({ children: c, href }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {c}
            </a>
          ),
          table: ({ children: c }) => (
            <div className="scroll-x">
              <table>{c}</table>
            </div>
          ),
          pre: ({ children: c }) => <pre className="code-block">{c}</pre>,
        }}
      >
        {escapeCurrency(children)}
      </ReactMarkdown>
    </Wrapper>
  );
}

export const Markdown = memo(MarkdownImpl);
