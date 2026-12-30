import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  parseCookies,
  requireAdmin,
  SESSION_COOKIE_NAME,
  verifyAdminPassword,
  verifySessionToken,
} from '../api/_lib/blogAuth.js';
import {
  isValidUuid,
  validateBlogPostInput,
} from '../api/_lib/blogValidation.js';
import { buildSitemapXml } from '../api/sitemap.xml.js';
import {
  extractHeadings,
  parseInlineMarkdown,
  parseMarkdownDocument,
} from '../src/lib/blogMarkdown.js';
import {
  buildArticleJsonLd,
  estimateReadTime,
  sanitizeUrl,
  slugify,
} from '../src/lib/blogUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

function makeMockRes() {
  const headers = {};
  let body = '';
  return {
    statusCode: 200,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    end(chunk = '') {
      body += chunk;
    },
    getHeaders() {
      return headers;
    },
    getBody() {
      return body;
    },
  };
}

describe('Editorial Blog — Auth & Security', () => {
  it('verifies ADMIN_BLOG_PASSWORD with timing-safe comparison and rejects wrong/empty values', () => {
    const prevPw = process.env.ADMIN_BLOG_PASSWORD;
    const prevSecret = process.env.ADMIN_BLOG_SESSION_SECRET;
    try {
      process.env.ADMIN_BLOG_PASSWORD = 'correct-horse-battery-staple';
      process.env.ADMIN_BLOG_SESSION_SECRET = '0123456789abcdef0123456789abcdef';

      assert.equal(verifyAdminPassword('correct-horse-battery-staple'), true);
      assert.equal(verifyAdminPassword('correct-horse-battery-stapl'), false);
      assert.equal(verifyAdminPassword('wrong-password'), false);
      assert.equal(verifyAdminPassword(''), false);
      assert.equal(verifyAdminPassword(null), false);
    } finally {
      if (prevPw === undefined) delete process.env.ADMIN_BLOG_PASSWORD;
      else process.env.ADMIN_BLOG_PASSWORD = prevPw;
      if (prevSecret === undefined) delete process.env.ADMIN_BLOG_SESSION_SECRET;
      else process.env.ADMIN_BLOG_SESSION_SECRET = prevSecret;
    }
  });

  it('signs, verifies, rejects tampered, and expires HMAC session cookies', () => {
    const prevPw = process.env.ADMIN_BLOG_PASSWORD;
    const prevSecret = process.env.ADMIN_BLOG_SESSION_SECRET;
    try {
      process.env.ADMIN_BLOG_PASSWORD = 'test-secret-password';
      process.env.ADMIN_BLOG_SESSION_SECRET = 'test-hmac-secret-at-least-32-chars!!';

      const now = 1_700_000_000_000;
      const token = createSessionToken(now);
      assert.ok(verifySessionToken(token, now + 1000));

      // Tamper with payload
      const tampered = token.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a'));
      assert.equal(verifySessionToken(tampered, now + 1000), null);

      // Expired after 12 hours
      assert.equal(verifySessionToken(token, now + 13 * 60 * 60 * 1000), null);

      // Cookie attributes
      const cookie = buildSessionCookie(token, { secure: true });
      assert.ok(cookie.includes(`${SESSION_COOKIE_NAME}=`));
      assert.ok(cookie.includes('HttpOnly'));
      assert.ok(cookie.includes('SameSite=Lax'));
      assert.ok(cookie.includes('Secure'));

      const cleared = buildClearSessionCookie({ secure: true });
      assert.ok(cleared.includes('Max-Age=0'));

      const parsed = parseCookies(`foo=bar; ${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`);
      assert.equal(parsed[SESSION_COOKIE_NAME], token);
    } finally {
      if (prevPw === undefined) delete process.env.ADMIN_BLOG_PASSWORD;
      else process.env.ADMIN_BLOG_PASSWORD = prevPw;
      if (prevSecret === undefined) delete process.env.ADMIN_BLOG_SESSION_SECRET;
      else process.env.ADMIN_BLOG_SESSION_SECRET = prevSecret;
    }
  });

  it('returns 401 for unauthenticated admin requests and 503 when password is unset', () => {
    const prevPw = process.env.ADMIN_BLOG_PASSWORD;
    try {
      delete process.env.ADMIN_BLOG_PASSWORD;
      const res503 = makeMockRes();
      assert.equal(requireAdmin({ headers: {} }, res503), null);
      assert.equal(res503.statusCode, 503);

      process.env.ADMIN_BLOG_PASSWORD = 'configured-password';
      const res401 = makeMockRes();
      assert.equal(requireAdmin({ headers: {} }, res401), null);
      assert.equal(res401.statusCode, 401);

      const token = createSessionToken();
      const resOk = makeMockRes();
      const session = requireAdmin(
        { headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` } },
        resOk
      );
      assert.equal(session?.role, 'blog_admin');
    } finally {
      if (prevPw === undefined) delete process.env.ADMIN_BLOG_PASSWORD;
      else process.env.ADMIN_BLOG_PASSWORD = prevPw;
    }
  });
});

describe('Editorial Blog — Validation, Markdown Sanitization & Links', () => {
  it('validates blog post payloads, auto-generates slugs, and estimates read time', () => {
    const res = validateBlogPostInput({
      title: 'How SMTP Handshakes Work in 2026!',
      excerpt: 'A practical deep-dive into live recipient mail server verification.',
      content_markdown: '## Overview\n\n' + 'word '.repeat(450),
      category: 'SMTP & DNS',
      cover_theme: 'emerald',
      status: 'published',
    });

    assert.equal(res.valid, true);
    assert.equal(res.data.slug, 'how-smtp-handshakes-work-in-2026');
    assert.equal(res.data.author_name, 'GhostLead Editorial Team');
    assert.equal(res.data.read_time_minutes, 3);
    assert.ok(res.data.published_at);

    const badCat = validateBlogPostInput({
      title: 'Bad Category',
      excerpt: 'Valid excerpt string for test.',
      content_markdown: 'Hello world',
      category: 'InvalidCategory',
    });
    assert.equal(badCat.valid, false);
    assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(slugify('Hello, World! — Test'), 'hello-world-test');
    assert.ok(estimateReadTime('one two three') >= 1);
  });

  it('blocks dangerous URL schemes and preserves valid external https links as dofollow', () => {
    assert.equal(sanitizeUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeUrl('JaVaScRiPt:alert(1)'), null);
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeUrl('vbscript:msgbox(1)'), null);

    const safeExt = sanitizeUrl('https://datatracker.ietf.org/doc/html/rfc5321');
    assert.deepEqual(safeExt, {
      href: 'https://datatracker.ietf.org/doc/html/rfc5321',
      isExternal: true,
    });

    const tokens = parseInlineMarkdown(
      'Read [RFC 5321](https://datatracker.ietf.org/doc/html/rfc5321) and [bad](javascript:alert(1))'
    );
    const linkToken = tokens.find((t) => t.type === 'link');
    assert.equal(linkToken?.href, 'https://datatracker.ietf.org/doc/html/rfc5321');
    assert.equal(linkToken?.isExternal, true);

    const hasDangerousLink = tokens.some(
      (t) => t.type === 'link' && String(t.href).includes('javascript:')
    );
    assert.equal(hasDangerousLink, false);

    // Ensure MarkdownRenderer never adds nofollow/ugc/sponsored to external links
    const rendererSrc = fs.readFileSync(
      path.join(repoRoot, 'src', 'components', 'blog', 'MarkdownRenderer.jsx'),
      'utf8'
    );
    assert.equal(rendererSrc.includes('rel="noopener noreferrer"'), true);
    assert.equal(rendererSrc.includes('nofollow'), false);
    assert.equal(rendererSrc.includes('ugc'), false);
    assert.equal(rendererSrc.includes('sponsored'), false);
    assert.equal(rendererSrc.includes('dangerouslySetInnerHTML'), false);
  });

  it('parses H2/H3 TOC headings, fenced code blocks, GFM tables, and callout boxes', () => {
    const md = [
      '## DNS Foundations',
      '',
      '> [!TIP]',
      '> Verify SPF, DKIM, and DMARC alignment.',
      '',
      '### Checking MX Records',
      '',
      '```bash',
      'dig +short MX ghostlead.co',
      '```',
      '',
      '| Record | Status |',
      '| --- | --- |',
      '| SPF | Pass |',
      '',
      '<script>alert("xss")</script>',
    ].join('\n');

    const { blocks, headings } = parseMarkdownDocument(md);
    assert.deepEqual(
      headings.map((h) => ({ level: h.level, id: h.id })),
      [
        { level: 2, id: 'dns-foundations' },
        { level: 3, id: 'checking-mx-records' },
      ]
    );
    assert.equal(extractHeadings(md).length, 2);
    assert.ok(blocks.some((b) => b.type === 'callout' && b.variant === 'TIP'));
    assert.ok(blocks.some((b) => b.type === 'code' && b.lang === 'bash'));
    assert.ok(blocks.some((b) => b.type === 'table' && b.rows.length === 1));
    // Raw HTML script tag is kept as inert paragraph text, never an HTML node
    assert.ok(
      blocks.some(
        (b) =>
          b.type === 'paragraph' &&
          b.children.some((c) => c.type === 'text' && c.value.includes('<script>'))
      )
    );
  });
});

describe('Editorial Blog — SEO, Sitemap, Schema & Wiring', () => {
  it('generates valid Article JSON-LD and dynamic sitemap.xml excluding /admin/blog and drafts', () => {
    const jsonLd = buildArticleJsonLd({
      slug: 'smtp-guide',
      title: 'SMTP Guide',
      meta_description: 'Meta desc',
      excerpt: 'Excerpt',
      category: 'SMTP & DNS',
      author_name: 'GhostLead Editorial Team',
      published_at: '2026-12-20T09:00:00Z',
      updated_at: '2026-12-21T09:00:00Z',
    });

    assert.equal(jsonLd['@type'], 'Article');
    assert.equal(jsonLd.headline, 'SMTP Guide');
    assert.equal(jsonLd.author.name, 'GhostLead Editorial Team');
    assert.equal(jsonLd.publisher.name, 'GhostLead');
    assert.equal(jsonLd.mainEntityOfPage['@id'], 'https://ghostlead.co/blog/smtp-guide');

    const xml = buildSitemapXml([
      {
        slug: 'published-post',
        status: 'published',
        updated_at: '2026-12-20T10:00:00Z',
      },
      {
        slug: 'secret-draft',
        status: 'draft',
        updated_at: '2026-12-20T10:00:00Z',
      },
    ]);

    assert.ok(xml.includes('https://ghostlead.co/blog/published-post'));
    assert.ok(xml.includes('<lastmod>2026-12-20</lastmod>'));
    assert.equal(xml.includes('secret-draft'), false);
    assert.equal(xml.includes('/admin/blog'), false);
  });

  it('includes SQL migration, Blog nav/footer links, robots.txt, and clean client source files', () => {
    const sql = fs.readFileSync(path.join(repoRoot, 'docs', 'sql', 'blog_posts.sql'), 'utf8');
    for (const col of [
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
    ]) {
      assert.ok(sql.includes(col), `SQL migration must include column "${col}"`);
    }
    assert.ok(sql.includes('enable row level security'));

    const navbar = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'Navbar.jsx'), 'utf8');
    const footer = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'Footer.jsx'), 'utf8');
    const robots = fs.readFileSync(path.join(repoRoot, 'public', 'robots.txt'), 'utf8');
    assert.ok(navbar.includes('href="/blog"'));
    assert.ok(footer.includes('href="/blog"'));
    assert.ok(robots.includes('Disallow: /admin/'));
    assert.ok(robots.includes('Sitemap: https://ghostlead.co/sitemap.xml'));

    // Source-guard compliance on new src/ blog files
    const forbidden = [
      ['console', '.'].join(''),
      ['local', 'Storage'].join(''),
      ['session', 'Storage'].join(''),
      ['SUPABASE', '_', 'SERVICE'].join(''),
      ['service', '_', 'role'].join(''),
    ];
    const clientFiles = [
      'src/lib/blogConfig.js',
      'src/lib/blogUtils.js',
      'src/lib/blogMarkdown.js',
      'src/lib/blogApi.js',
      'src/lib/blogSeo.js',
      'src/components/blog/BlogCoverGraphic.jsx',
      'src/components/blog/MarkdownRenderer.jsx',
      'src/components/blog/BlogIndexPage.jsx',
      'src/components/blog/BlogArticlePage.jsx',
      'src/components/blog/BlogAdminPage.jsx',
    ];
    for (const rel of clientFiles) {
      const content = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
      for (const token of forbidden) {
        assert.equal(
          content.includes(token),
          false,
          `Forbidden token "${token}" found in ${rel}`
        );
      }
    }
  });

  it('routes dynamic blog and admin API endpoints explicitly in vercel.json without bracket fallback traps', () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8')
    );
    const rewrites = vercelConfig.rewrites || [];

    const blogSlugRewrite = rewrites.find((r) => r.source === '/api/blog/:slug');
    assert.equal(blogSlugRewrite?.destination, '/api/blog-post?slug=:slug');

    const adminPostRewrite = rewrites.find((r) => r.source === '/api/admin/blog/posts/:id');
    assert.equal(adminPostRewrite?.destination, '/api/admin/blog/post?id=:id');

    const spaFallback = rewrites.at(-1);
    assert.equal(spaFallback?.source, '/((?!api/).*)');
    assert.equal(spaFallback?.destination, '/');

    // Confirm rewritten destination files exist and old bracket files are removed
    assert.equal(fs.existsSync(path.join(repoRoot, 'api', 'blog-post.js')), true);
    assert.equal(fs.existsSync(path.join(repoRoot, 'api', 'admin', 'blog', 'post.js')), true);
    assert.equal(fs.existsSync(path.join(repoRoot, 'api', 'blog', '[slug].js')), false);
    assert.equal(
      fs.existsSync(path.join(repoRoot, 'api', 'admin', 'blog', 'posts', '[id].js')),
      false
    );

    // Ensure every seeded article contains full content_markdown and parses into rich AST blocks
    const seedSql = fs.readFileSync(
      path.join(repoRoot, 'docs', 'sql', 'seed_blog_posts.sql'),
      'utf8'
    );
    const mdBlocks = [...seedSql.matchAll(/\$md_(\d+)\$([\s\S]*?)\$md_\1\$/g)];
    assert.equal(mdBlocks.length, 5);
    for (const [, , md] of mdBlocks) {
      assert.ok(md.trim().length > 5000);
      const { blocks, headings } = parseMarkdownDocument(md);
      assert.ok(blocks.length >= 20);
      assert.ok(headings.length >= 5);
      for (const expectedType of ['heading', 'paragraph', 'code', 'table', 'callout']) {
        assert.ok(
          blocks.some((b) => b.type === expectedType),
          `Expected block type "${expectedType}" in seeded article`
        );
      }
      assert.ok(blocks.some((b) => b.type === 'ul' || b.type === 'ol'));
    }

    // Confirm BlogArticlePage reads content_markdown (matching API PUBLIC_POST_COLUMNS)
    const articlePage = fs.readFileSync(
      path.join(repoRoot, 'src', 'components', 'blog', 'BlogArticlePage.jsx'),
      'utf8'
    );
    assert.ok(articlePage.includes('post.content_markdown'));
  });

  it('rejects 200 HTML responses instead of silently returning null in blogApi', async () => {
    const { fetchPublishedPostBySlug } = await import('../src/lib/blogApi.js');
    const prevFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : null) },
        async json() {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      });
      await assert.rejects(
        () => fetchPublishedPostBySlug('sample-slug'),
        /HTML instead of JSON/i
      );
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
