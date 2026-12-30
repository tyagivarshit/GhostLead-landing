import { DEFAULT_AUTHOR_NAME, SITE_ORIGIN } from './blogConfig.js';

export function slugify(input = '') {
  return String(input)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

export function estimateReadTime(markdown = '') {
  const words = String(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~[\]()!|-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.min(120, Math.ceil(words / 220)));
}

export function formatBlogDate(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function toDateInputValue(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * Validates and normalizes link URLs.
 * Allows http:, https:, mailto:, relative paths (/), and hash anchors (#).
 * Blocks javascript:, data:, vbscript:, file:, and malformed schemes.
 */
export function sanitizeUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  // Reject control characters and whitespace tricks inside protocols
  let stripped = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code > 32 && code !== 127) {
      stripped += trimmed[i];
    }
  }
  stripped = stripped.toLowerCase();

  if (
    stripped.startsWith('javascript:') ||
    stripped.startsWith('data:') ||
    stripped.startsWith('vbscript:') ||
    stripped.startsWith('file:')
  ) {
    return null;
  }

  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return { href: trimmed, isExternal: false };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { href: parsed.toString(), isExternal: true };
    }
    if (parsed.protocol === 'mailto:') {
      return { href: parsed.toString(), isExternal: false };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildArticleJsonLd(post) {
  if (!post) return null;
  const canonicalUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
  const description = post.meta_description || post.excerpt || '';
  const publishedIso = post.published_at || post.created_at || new Date().toISOString();
  const modifiedIso = post.updated_at || publishedIso;

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description,
    author: {
      '@type': 'Organization',
      name: post.author_name || DEFAULT_AUTHOR_NAME,
    },
    publisher: {
      '@type': 'Organization',
      name: 'GhostLead',
      url: SITE_ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_ORIGIN}/logo.png`,
      },
    },
    datePublished: publishedIso,
    dateModified: modifiedIso,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    articleSection: post.category || 'Deliverability',
  };
}
