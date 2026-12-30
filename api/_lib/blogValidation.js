export const BLOG_CATEGORIES = [
  'Deliverability',
  'SMTP & DNS',
  'Cold Outreach',
  'B2B Growth',
];

export const BLOG_COVER_THEMES = [
  'indigo',
  'emerald',
  'slate',
  'cyan',
  'violet',
  'obsidian',
];

export const BLOG_STATUSES = ['draft', 'published'];

export const DEFAULT_AUTHOR_NAME = 'GhostLead Editorial Team';

export const PUBLIC_POST_COLUMNS = [
  'id',
  'slug',
  'title',
  'meta_description',
  'excerpt',
  'content_markdown',
  'category',
  'author_name',
  'cover_theme',
  'read_time_minutes',
  'is_featured',
  'status',
  'published_at',
  'created_at',
  'updated_at',
].join(', ');

export const PUBLIC_LIST_COLUMNS = [
  'id',
  'slug',
  'title',
  'meta_description',
  'excerpt',
  'category',
  'author_name',
  'cover_theme',
  'read_time_minutes',
  'is_featured',
  'status',
  'published_at',
  'created_at',
  'updated_at',
].join(', ');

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

function normalizeIsoDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function validateBlogPostInput(rawInput, { partial = false } = {}) {
  if (!rawInput || typeof rawInput !== 'object') {
    return { valid: false, error: 'Invalid JSON payload.' };
  }

  const data = {};

  if (!partial || 'title' in rawInput) {
    const title = String(rawInput.title ?? '').trim();
    if (title.length < 2 || title.length > 220) {
      return { valid: false, error: 'Title must be between 2 and 220 characters.' };
    }
    data.title = title;
  }

  if (!partial || 'slug' in rawInput) {
    const rawSlug = rawInput.slug ? String(rawInput.slug) : data.title || '';
    const slug = slugify(rawSlug);
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) {
      return { valid: false, error: 'Slug must contain lowercase letters, numbers, and hyphens only.' };
    }
    data.slug = slug;
  }

  if (!partial || 'meta_description' in rawInput) {
    const metaDescription = String(rawInput.meta_description ?? '').trim();
    if (metaDescription.length > 320) {
      return { valid: false, error: 'Meta description must be 320 characters or fewer.' };
    }
    data.meta_description = metaDescription;
  }

  if (!partial || 'excerpt' in rawInput) {
    const excerpt = String(rawInput.excerpt ?? '').trim();
    if (excerpt.length < 10 || excerpt.length > 600) {
      return { valid: false, error: 'Excerpt must be between 10 and 600 characters.' };
    }
    data.excerpt = excerpt;
  }

  if (!partial || 'content_markdown' in rawInput) {
    const contentMarkdown = String(rawInput.content_markdown ?? '');
    if (contentMarkdown.trim().length === 0) {
      return { valid: false, error: 'Article Markdown content cannot be empty.' };
    }
    if (contentMarkdown.length > 500_000) {
      return { valid: false, error: 'Article Markdown content exceeds size limit.' };
    }
    data.content_markdown = contentMarkdown;
  }

  if (!partial || 'category' in rawInput) {
    const category = String(rawInput.category ?? '').trim();
    if (!BLOG_CATEGORIES.includes(category)) {
      return {
        valid: false,
        error: `Category must be one of: ${BLOG_CATEGORIES.join(', ')}.`,
      };
    }
    data.category = category;
  }

  if (!partial || 'author_name' in rawInput) {
    const authorName = String(rawInput.author_name ?? '').trim() || DEFAULT_AUTHOR_NAME;
    if (authorName.length > 120) {
      return { valid: false, error: 'Author name must be 120 characters or fewer.' };
    }
    data.author_name = authorName;
  }

  if (!partial || 'cover_theme' in rawInput) {
    const coverTheme = String(rawInput.cover_theme ?? 'indigo').trim().toLowerCase();
    if (!BLOG_COVER_THEMES.includes(coverTheme)) {
      return {
        valid: false,
        error: `Cover theme must be one of: ${BLOG_COVER_THEMES.join(', ')}.`,
      };
    }
    data.cover_theme = coverTheme;
  }

  if ('read_time_minutes' in rawInput && rawInput.read_time_minutes !== '' && rawInput.read_time_minutes !== null) {
    const parsed = Number(rawInput.read_time_minutes);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 120) {
      return { valid: false, error: 'Read time must be between 1 and 120 minutes.' };
    }
    data.read_time_minutes = Math.round(parsed);
  } else if (data.content_markdown) {
    data.read_time_minutes = estimateReadTime(data.content_markdown);
  }

  if (!partial || 'is_featured' in rawInput) {
    data.is_featured = Boolean(rawInput.is_featured);
  }

  if (!partial || 'status' in rawInput) {
    const status = String(rawInput.status ?? 'draft').trim().toLowerCase();
    if (!BLOG_STATUSES.includes(status)) {
      return { valid: false, error: 'Status must be "draft" or "published".' };
    }
    data.status = status;
  }

  if (!partial || 'published_at' in rawInput) {
    const normalized = normalizeIsoDate(rawInput.published_at);
    if (normalized === undefined) {
      return { valid: false, error: 'Publish date must be a valid date.' };
    }
    if (normalized !== null) {
      data.published_at = normalized;
    } else if (data.status === 'published') {
      data.published_at = new Date().toISOString();
    } else if ('published_at' in rawInput) {
      data.published_at = null;
    }
  }

  if (!data.meta_description && !partial && data.excerpt) {
    data.meta_description = data.excerpt.slice(0, 160);
  }

  return { valid: true, data };
}

export function isValidUuid(value = '') {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value).trim()
  );
}
