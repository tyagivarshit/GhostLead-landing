import { useMemo, useState } from 'react';
import { Check, Copy, Info, Lightbulb, AlertTriangle, ShieldAlert } from 'lucide-react';
import { parseMarkdownDocument } from '../../lib/blogMarkdown';

const CALLOUT_CONFIG = {
  NOTE: {
    label: 'Note',
    icon: Info,
    container: 'bg-indigo-500/10 border-indigo-400/30 text-indigo-100',
    iconClass: 'text-indigo-400',
    labelClass: 'text-indigo-300',
  },
  TIP: {
    label: 'Tip',
    icon: Lightbulb,
    container: 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100',
    iconClass: 'text-emerald-400',
    labelClass: 'text-emerald-300',
  },
  IMPORTANT: {
    label: 'Important',
    icon: ShieldAlert,
    container: 'bg-cyan-500/10 border-cyan-400/30 text-cyan-100',
    iconClass: 'text-cyan-400',
    labelClass: 'text-cyan-300',
  },
  WARNING: {
    label: 'Warning',
    icon: AlertTriangle,
    container: 'bg-amber-500/10 border-amber-400/30 text-amber-100',
    iconClass: 'text-amber-400',
    labelClass: 'text-amber-300',
  },
  CAUTION: {
    label: 'Caution',
    icon: AlertTriangle,
    container: 'bg-rose-500/10 border-rose-400/30 text-rose-100',
    iconClass: 'text-rose-400',
    labelClass: 'text-rose-300',
  },
};

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-6 rounded-2xl overflow-hidden border border-white/10 bg-[#050811] shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 bg-white/[0.03] border-b border-white/[0.07]">
        <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          aria-label="Copy code snippet"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 sm:p-5 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineNodes(nodes, keyPrefix = 'in') {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.value}</span>;
      case 'code':
        return (
          <code
            key={key}
            className="px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/10 font-mono text-[0.875em] text-indigo-200"
          >
            {node.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-white">
            {renderInlineNodes(node.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic text-slate-200">
            {renderInlineNodes(node.children, key)}
          </em>
        );
      case 'del':
        return (
          <del key={key} className="line-through text-slate-500">
            {renderInlineNodes(node.children, key)}
          </del>
        );
      case 'link':
        // External https/http links stay clean DOFOLLOW links (rel="noopener noreferrer" only).
        if (node.isExternal) {
          return (
            <a
              key={key}
              href={node.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-300 hover:text-indigo-200 underline decoration-indigo-400/50 underline-offset-4 hover:decoration-indigo-300 transition-colors"
            >
              {renderInlineNodes(node.children, key)}
            </a>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            className="text-indigo-300 hover:text-indigo-200 underline decoration-indigo-400/50 underline-offset-4 hover:decoration-indigo-300 transition-colors"
          >
            {renderInlineNodes(node.children, key)}
          </a>
        );
      default:
        return null;
    }
  });
}

/**
 * Safe React Markdown renderer built strictly from React elements (no raw HTML injection).
 * Raw HTML is rendered as harmless escaped text; javascript:/data: links are stripped.
 */
export function MarkdownRenderer({ content = '', className = '' }) {
  const { blocks } = useMemo(() => parseMarkdownDocument(content), [content]);

  if (blocks.length === 0) {
    return (
      <p className="text-slate-500 italic text-sm">
        Start writing Markdown to see a live editorial preview...
      </p>
    );
  }

  return (
    <div className={`space-y-5 text-[16px] leading-[1.78] text-slate-300 ${className}`}>
      {blocks.map((block, idx) => {
        const key = `blk-${idx}`;
        switch (block.type) {
          case 'heading': {
            if (block.level === 1) {
              return (
                <h1
                  key={key}
                  id={block.id}
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-white mt-10 mb-4 scroll-mt-28 leading-tight"
                >
                  {renderInlineNodes(block.children, key)}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2
                  key={key}
                  id={block.id}
                  className="text-2xl sm:text-[26px] font-semibold tracking-tight text-white mt-11 mb-4 pb-2.5 border-b border-white/[0.08] scroll-mt-28 leading-snug group"
                >
                  <a href={`#${block.id}`} className="hover:text-indigo-200 transition-colors">
                    {renderInlineNodes(block.children, key)}
                  </a>
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3
                  key={key}
                  id={block.id}
                  className="text-xl font-semibold tracking-tight text-slate-100 mt-8 mb-3 scroll-mt-28 leading-snug"
                >
                  <a href={`#${block.id}`} className="hover:text-indigo-200 transition-colors">
                    {renderInlineNodes(block.children, key)}
                  </a>
                </h3>
              );
            }
            return (
              <h4
                key={key}
                id={block.id}
                className="text-base font-semibold uppercase tracking-wider text-slate-300 mt-6 mb-2 scroll-mt-28"
              >
                {renderInlineNodes(block.children, key)}
              </h4>
            );
          }

          case 'paragraph':
            return (
              <p key={key} className="text-slate-300 leading-[1.78]">
                {renderInlineNodes(block.children, key)}
              </p>
            );

          case 'ul':
            return (
              <ul key={key} className="my-5 space-y-2.5 pl-6 list-disc marker:text-indigo-400">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`} className="pl-1 text-slate-300 leading-relaxed">
                    {renderInlineNodes(item, `${key}-li-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={key} className="my-5 space-y-2.5 pl-6 list-decimal marker:text-indigo-400 marker:font-mono marker:text-sm">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`} className="pl-1 text-slate-300 leading-relaxed">
                    {renderInlineNodes(item, `${key}-li-${itemIdx}`)}
                  </li>
                ))}
              </ol>
            );

          case 'code':
            return <CodeBlock key={key} lang={block.lang} code={block.code} />;

          case 'callout': {
            const cfg = CALLOUT_CONFIG[block.variant] || CALLOUT_CONFIG.NOTE;
            const Icon = cfg.icon;
            return (
              <aside
                key={key}
                className={`my-6 rounded-2xl border p-5 ${cfg.container}`}
              >
                <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2 ${cfg.labelClass}`}>
                  <Icon className={`w-4 h-4 ${cfg.iconClass}`} />
                  <span>{cfg.label}</span>
                </div>
                <div className="space-y-2.5 text-[15px] leading-relaxed">
                  {block.paragraphs.map((para, pIdx) => (
                    <p key={`${key}-p-${pIdx}`}>{renderInlineNodes(para, `${key}-p-${pIdx}`)}</p>
                  ))}
                </div>
              </aside>
            );
          }

          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="my-6 border-l-2 border-indigo-400/70 bg-white/[0.025] rounded-r-xl pl-5 pr-4 py-3.5 text-slate-200 italic space-y-2"
              >
                {block.paragraphs.map((para, pIdx) => (
                  <p key={`${key}-q-${pIdx}`}>{renderInlineNodes(para, `${key}-q-${pIdx}`)}</p>
                ))}
              </blockquote>
            );

          case 'table':
            return (
              <div
                key={key}
                className="my-6 overflow-x-auto rounded-2xl border border-white/10 bg-[#070c18]"
              >
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-white/[0.04] border-b border-white/10">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={`${key}-th-${hIdx}`}
                          className="px-4 py-3 font-semibold text-white whitespace-nowrap"
                        >
                          {renderInlineNodes(header, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={`${key}-tr-${rIdx}`}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        {row.map((cell, cIdx) => (
                          <td key={`${key}-td-${rIdx}-${cIdx}`} className="px-4 py-3 text-slate-300 align-top">
                            {renderInlineNodes(cell, `${key}-td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'hr':
            return <hr key={key} className="my-10 border-t border-white/10" />;

          default:
            return null;
        }
      })}
    </div>
  );
}

export default MarkdownRenderer;
