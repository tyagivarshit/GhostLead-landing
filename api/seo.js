import { getPublicSupabaseClient } from './_lib/supabaseAdmin.js';
import { PUBLIC_POST_COLUMNS, slugify } from './_lib/blogValidation.js';

const SITE_ORIGIN = 'https://ghostlead.co';

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function renderHtmlPage({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  robots = 'index, follow',
  jsonLd = null,
  bodyHtml = '',
}) {
  const jsonLdScript = jsonLd
    ? `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${escapeHtml(robots)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="GhostLead" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    ${jsonLdScript}
  </head>
  <body>
    ${bodyHtml}
  </body>
</html>`;
}

export default async function handler(req, res) {
  const url = new URL(req.url || '/', SITE_ORIGIN);
  const targetPath = (url.searchParams.get('path') || '/blog').replace(/\/+$/, '') || '/';

  if (targetPath === '/admin/blog' || targetPath.startsWith('/admin/')) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      renderHtmlPage({
        title: 'Admin — GhostLead Blog',
        description: 'GhostLead editorial blog management.',
        canonicalUrl: `${SITE_ORIGIN}/admin/blog`,
        robots: 'noindex, nofollow',
        bodyHtml: '<main><h1>GhostLead Admin</h1></main>',
      })
    );
    return;
  }

  if (targetPath === '/blog') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.end(
      renderHtmlPage({
        title: 'GhostLead Insights — Email Deliverability, SMTP Engineering & B2B Growth',
        description:
          'Technical guides, SMTP diagnostics, DNS authentication playbooks, and B2B cold outreach research from the GhostLead engineering team.',
        canonicalUrl: `${SITE_ORIGIN}/blog`,
        ogType: 'website',
        bodyHtml:
          '<main><h1>GhostLead Insights: Email Deliverability, SMTP Engineering &amp; B2B Growth</h1></main>',
      })
    );
    return;
  }

  const slugMatch = targetPath.match(/^\/blog\/([^/]+)$/);
  if (slugMatch) {
    const slug = slugify(decodeURIComponent(slugMatch[1]));
    const supabase = getPublicSupabaseClient();
    if (supabase && slug) {
      try {
        const nowIso = new Date().toISOString();
        const { data: post } = await supabase
          .from('blog_posts')
          .select(PUBLIC_POST_COLUMNS)
          .eq('slug', slug)
          .eq('status', 'published')
          .or(`published_at.is.null,published_at.lte.${nowIso}`)
          .maybeSingle();

        if (post) {
          const canonicalUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
          const description = post.meta_description || post.excerpt || '';
          const publishedIso = post.published_at || post.created_at;
          const modifiedIso = post.updated_at || publishedIso;
          const jsonLd = {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: post.title,
            description,
            author: {
              '@type': 'Organization',
              name: post.author_name || 'GhostLead Editorial Team',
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
            articleSection: post.category,
          };

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
          res.end(
            renderHtmlPage({
              title: `${post.title} — GhostLead Blog`,
              description,
              canonicalUrl,
              ogType: 'article',
              jsonLd,
              bodyHtml: `<article><h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(post.excerpt)}</p></article>`,
            })
          );
          return;
        }
      } catch {
        // Fall through to 404
      }
    }

    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      renderHtmlPage({
        title: 'Article Not Found — GhostLead Blog',
        description: 'The requested article does not exist or has not been published yet.',
        canonicalUrl: `${SITE_ORIGIN}/blog/${slug}`,
        robots: 'noindex, follow',
        bodyHtml: '<main><h1>404 — Article Not Found</h1></main>',
      })
    );
    return;
  }

  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end('Not Found');
}
