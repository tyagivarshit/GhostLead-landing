import { useMemo, useState } from 'react';
import { Check, Copy, Info, Lightbulb, AlertTriangle, ShieldAlert } from 'lucide-react';
import { parseMarkdownDocument } from '../../lib/blogMarkdown';

const CALLOUT_CONFIG = {
  NOTE: {
    label: 'Note',
    icon: Info,
    container: 'bg-blue-50/80 border-blue-200 text-slate-800',
    iconClass: 'text-[#2563EB]',
    labelClass: 'text-[#1D4ED8]',
  },
  TIP: {
    label: 'Tip',
    icon: Lightbulb,
    container: 'bg-emerald-50/80 border-emerald-200 text-slate-800',
    iconClass: 'text-emerald-600',
    labelClass: 'text-emerald-700',
  },
  IMPORTANT: {
    label: 'Important',
    icon: ShieldAlert,
    container: 'bg-sky-50/80 border-sky-200 text-slate-800',
    iconClass: 'text-sky-600',
    labelClass: 'text-sky-700',
  },
  WARNING: {
    label: 'Warning',
    icon: AlertTriangle,
    container: 'bg-amber-50/80 border-amber-200 text-slate-800',
    iconClass: 'text-amber-600',
    labelClass: 'text-amber-800',
  },
  CAUTION: {
    label: 'Caution',
    icon: AlertTriangle,
    container: 'bg-rose-50/80 border-rose-200 text-slate-800',
    iconClass: 'text-rose-600',
    labelClass: 'text-rose-700',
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
    <div className="my-6 rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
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
      <pre className="p-4 sm:p-5 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-100">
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
            className="px-1.5 py-0.5 rounded-md bg-slate-100 border border-[#E2E8F0] font-mono text-[0.875em] text-[#1D4ED8]"
          >
            {node.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-[#0F172A]">
            {renderInlineNodes(node.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic text-slate-700">
            {renderInlineNodes(node.children, key)}
          </em>
        );
      case 'del':
        return (
          <del key={key} className="line-through text-slate-400">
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
              className="text-[#2563EB] hover:text-[#1D4ED8] font-medium underline decoration-blue-300 underline-offset-4 hover:decoration-[#2563EB] transition-colors"
            >
              {renderInlineNodes(node.children, key)}
            </a>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            className="text-[#2563EB] hover:text-[#1D4ED8] font-medium underline decoration-blue-300 underline-offset-4 hover:decoration-[#2563EB] transition-colors"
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
export function MarkdownRenderer({
  content = '',
  className = '',
  emptyMessage = 'Start writing Markdown to see a live editorial preview...',
}) {
  const { blocks } = useMemo(() => parseMarkdownDocument(content), [content]);

  if (blocks.length === 0) {
    return (
      <p className="text-slate-400 italic text-sm">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className={`space-y-5 text-[16px] leading-[1.78] text-[#475569] ${className}`}>
      {blocks.map((block, idx) => {
        const key = `blk-${idx}`;
        switch (block.type) {
          case 'heading': {
            if (block.level === 1) {
              return (
                <h1
                  key={key}
                  id={block.id}
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] mt-10 mb-4 scroll-mt-28 leading-tight"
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
                  className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0F172A] mt-11 mb-4 pb-2.5 border-b border-[#E2E8F0] scroll-mt-28 leading-snug group"
                >
                  <a href={`#${block.id}`} className="hover:text-[#2563EB] transition-colors">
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
                  className="text-xl font-semibold tracking-tight text-[#0F172A] mt-8 mb-3 scroll-mt-28 leading-snug"
                >
                  <a href={`#${block.id}`} className="hover:text-[#2563EB] transition-colors">
                    {renderInlineNodes(block.children, key)}
                  </a>
                </h3>
              );
            }
            return (
              <h4
                key={key}
                id={block.id}
                className="text-base font-semibold uppercase tracking-wider text-slate-600 mt-6 mb-2 scroll-mt-28"
              >
                {renderInlineNodes(block.children, key)}
              </h4>
            );
          }

          case 'paragraph':
            return (
              <p key={key} className="text-[#475569] leading-[1.78]">
                {renderInlineNodes(block.children, key)}
              </p>
            );

          case 'ul':
            return (
              <ul key={key} className="my-5 space-y-2.5 pl-6 list-disc marker:text-[#2563EB]">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`} className="pl-1 text-[#475569] leading-relaxed">
                    {renderInlineNodes(item, `${key}-li-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={key} className="my-5 space-y-2.5 pl-6 list-decimal marker:text-[#2563EB] marker:font-mono marker:text-sm">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`} className="pl-1 text-[#475569] leading-relaxed">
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
                <div className="space-y-2.5 text-[15px] leading-relaxed text-slate-700">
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
                className="my-6 border-l-2 border-[#2563EB] bg-[#F8FAFC] rounded-r-xl pl-5 pr-4 py-3.5 text-slate-700 italic space-y-2"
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
                className="my-6 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs"
              >
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={`${key}-th-${hIdx}`}
                          className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap"
                        >
                          {renderInlineNodes(header, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={`${key}-tr-${rIdx}`}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        {row.map((cell, cIdx) => (
                          <td key={`${key}-td-${rIdx}-${cIdx}`} className="px-4 py-3 text-[#475569] align-top">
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
            return <hr key={key} className="my-10 border-t border-[#E2E8F0]" />;

          default:
            return null;
        }
      })}
    </div>
  );
}

export default MarkdownRenderer;
