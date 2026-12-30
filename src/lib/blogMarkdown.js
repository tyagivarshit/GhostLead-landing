import { sanitizeUrl, slugify } from './blogUtils.js';

const CALLOUT_REGEX = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i;

function makeUniqueSlug(text, usedSlugs) {
  const base = slugify(text) || 'section';
  if (!usedSlugs.has(base)) {
    usedSlugs.add(base);
    return base;
  }
  let counter = 2;
  while (usedSlugs.has(`${base}-${counter}`)) {
    counter += 1;
  }
  const unique = `${base}-${counter}`;
  usedSlugs.add(unique);
  return unique;
}

/**
 * Tokenizes inline Markdown into safe AST nodes (zero raw HTML execution).
 * External https/http links always preserve clean dofollow semantics.
 */
export function parseInlineMarkdown(text = '') {
  const source = String(text || '');
  const tokens = [];
  let cursor = 0;

  while (cursor < source.length) {
    // 1. Inline code: `code`
    if (source[cursor] === '`') {
      const end = source.indexOf('`', cursor + 1);
      if (end !== -1) {
        tokens.push({ type: 'code', value: source.slice(cursor + 1, end) });
        cursor = end + 1;
        continue;
      }
    }

    // 2. Links: [label](url)
    if (source[cursor] === '[') {
      const closeBracket = source.indexOf(']', cursor + 1);
      if (closeBracket !== -1 && source[closeBracket + 1] === '(') {
        const closeParen = source.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const label = source.slice(cursor + 1, closeBracket);
          const rawUrl = source.slice(closeBracket + 2, closeParen);
          const safe = sanitizeUrl(rawUrl);
          if (safe) {
            tokens.push({
              type: 'link',
              href: safe.href,
              isExternal: safe.isExternal,
              children: parseInlineMarkdown(label),
            });
          } else {
            // Disallowed scheme (e.g., javascript:): render label as safe plain text
            tokens.push({ type: 'text', value: label });
          }
          cursor = closeParen + 1;
          continue;
        }
      }
    }

    // 3. Bold: **text** or __text__
    if (source.startsWith('**', cursor) || source.startsWith('__', cursor)) {
      const marker = source.slice(cursor, cursor + 2);
      const end = source.indexOf(marker, cursor + 2);
      if (end !== -1) {
        tokens.push({
          type: 'strong',
          children: parseInlineMarkdown(source.slice(cursor + 2, end)),
        });
        cursor = end + 2;
        continue;
      }
    }

    // 4. Strikethrough: ~~text~~
    if (source.startsWith('~~', cursor)) {
      const end = source.indexOf('~~', cursor + 2);
      if (end !== -1) {
        tokens.push({
          type: 'del',
          children: parseInlineMarkdown(source.slice(cursor + 2, end)),
        });
        cursor = end + 2;
        continue;
      }
    }

    // 5. Italic: *text* or _text_
    if (
      (source[cursor] === '*' && source[cursor + 1] !== ' ') ||
      (source[cursor] === '_' &&
        source[cursor + 1] !== ' ' &&
        (cursor === 0 || /\s|\(/.test(source[cursor - 1])))
    ) {
      const marker = source[cursor];
      const end = source.indexOf(marker, cursor + 1);
      if (end !== -1 && end > cursor + 1) {
        const inner = source.slice(cursor + 1, end);
        if (!inner.startsWith(' ') && !inner.endsWith(' ')) {
          tokens.push({
            type: 'em',
            children: parseInlineMarkdown(inner),
          });
          cursor = end + 1;
          continue;
        }
      }
    }

    // 6. Plain text (consume until next potential token character)
    let next = cursor + 1;
    while (
      next < source.length &&
      source[next] !== '`' &&
      source[next] !== '[' &&
      source[next] !== '*' &&
      source[next] !== '_' &&
      source[next] !== '~'
    ) {
      next += 1;
    }
    tokens.push({ type: 'text', value: source.slice(cursor, next) });
    cursor = next;
  }

  return tokens;
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparatorLine(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(trimmed);
}

/**
 * Parses a Markdown document into safe block-level AST nodes.
 * Returns { blocks, headings } where headings contains H2/H3 entries for the TOC.
 */
export function parseMarkdownDocument(markdown = '') {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  const headings = [];
  const usedSlugs = new Set();

  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Blank line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block: ```lang
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().split(/\s+/)[0] || '';
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({
        type: 'code',
        lang: lang.toLowerCase(),
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# through ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].trim().replace(/\s+#+$/, '');
      const id = makeUniqueSlug(rawText, usedSlugs);
      const plainText = rawText
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .trim();

      blocks.push({
        type: 'heading',
        level,
        id,
        text: plainText,
        children: parseInlineMarkdown(rawText),
      });

      if (level === 2 || level === 3) {
        headings.push({ level, id, text: plainText });
      }
      i += 1;
      continue;
    }

    // Blockquote / Callout (> [!NOTE] ...)
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }

      const firstLine = quoteLines[0] || '';
      const calloutMatch = firstLine.match(CALLOUT_REGEX);
      if (calloutMatch) {
        const variant = calloutMatch[1].toUpperCase();
        const inlineRest = calloutMatch[2]?.trim();
        const bodyLines = inlineRest ? [inlineRest, ...quoteLines.slice(1)] : quoteLines.slice(1);
        const bodyText = bodyLines.join(' ').trim();
        blocks.push({
          type: 'callout',
          variant,
          paragraphs: bodyLines
            .join('\n')
            .split(/\n{2,}/)
            .map((p) => p.replace(/\n/g, ' ').trim())
            .filter(Boolean)
            .map((p) => parseInlineMarkdown(p)),
          raw: bodyText,
        });
      } else {
        const paragraphs = quoteLines
          .join('\n')
          .split(/\n{2,}/)
          .map((p) => p.replace(/\n/g, ' ').trim())
          .filter(Boolean)
          .map((p) => parseInlineMarkdown(p));
        blocks.push({
          type: 'blockquote',
          paragraphs,
        });
      }
      continue;
    }

    // GFM Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line).map((cell) => parseInlineMarkdown(cell));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]).map((cell) => parseInlineMarkdown(cell)));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list (- item or * item)
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*[-*+]\s+/, '').trim();
        items.push(parseInlineMarkdown(itemText));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*\d+\.\s+/, '').trim();
        items.push(parseInlineMarkdown(itemText));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (gather consecutive plain lines)
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim.startsWith('```') ||
        curTrim.startsWith('>') ||
        /^(#{1,4})\s+/.test(curTrim) ||
        /^(?:---|\*\*\*|___)$/.test(curTrim) ||
        /^[-*+]\s+/.test(curTrim) ||
        /^\d+\.\s+/.test(curTrim) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        children: parseInlineMarkdown(paraLines.join(' ')),
      });
    }
  }

  return { blocks, headings };
}

export function extractHeadings(markdown = '') {
  return parseMarkdownDocument(markdown).headings;
}
