import { getPublicSupabaseClient } from './_lib/supabaseAdmin.js';

const SITE_ORIGIN = 'https://ghostlead.co';

const STATIC_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/pricing', changefreq: 'weekly', priority: '0.9' },
  { path: '/agency', changefreq: 'weekly', priority: '0.8' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/terms', changefreq: 'monthly', priority: '0.3' },
  { path: '/privacy', changefreq: 'monthly', priority: '0.3' },
  { path: '/refund', changefreq: 'monthly', priority: '0.3' },
];

export function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(posts = []) {
  const entries = [];

  for (const route of STATIC_ROUTES) {
    entries.push(
      [
        '  <url>',
        `    <loc>${escapeXml(`${SITE_ORIGIN}${route.path}`)}</loc>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '  </url>',
      ].join('\n')
    );
  }

  for (const post of posts) {
    if (!post?.slug || post.status !== 'published') continue;
    const lastmodRaw = post.updated_at || post.published_at || '';
    const lastmodDate = lastmodRaw ? new Date(lastmodRaw) : null;
    const lastmod =
      lastmodDate && !Number.isNaN(lastmodDate.getTime())
        ? lastmodDate.toISOString().split('T')[0]
        : '';

    const lines = [
      '  <url>',
      `    <loc>${escapeXml(`${SITE_ORIGIN}/blog/${post.slug}`)}</loc>`,
    ];
    if (lastmod) {
      lines.push(`    <lastmod>${lastmod}</lastmod>`);
    }
    lines.push('    <changefreq>weekly</changefreq>');
    lines.push('    <priority>0.8</priority>');
    lines.push('  </url>');
    entries.push(lines.join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
  ].join('\n');
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  let posts = [];
  const supabase = getPublicSupabaseClient();
  if (supabase) {
    try {
      const nowIso = new Date().toISOString();
      const { data } = await supabase
        .from('blog_posts')
        .select('slug, status, published_at, updated_at')
        .eq('status', 'published')
        .or(`published_at.is.null,published_at.lte.${nowIso}`)
        .order('published_at', { ascending: false, nullsFirst: false });
      if (Array.isArray(data)) {
        posts = data;
      }
    } catch {
      posts = [];
    }
  }

  const xml = buildSitemapXml(posts);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(req.method === 'HEAD' ? '' : xml);
}
