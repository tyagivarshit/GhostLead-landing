import { sendJson } from '../_lib/blogAuth.js';
import { getPublicSupabaseClient } from '../_lib/supabaseAdmin.js';
import { PUBLIC_POST_COLUMNS, slugify } from '../_lib/blogValidation.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const supabase = getPublicSupabaseClient();
  if (!supabase) {
    return sendJson(res, 503, { error: 'Blog database is not configured.' });
  }

  try {
    const rawSlug = req.query?.slug || (req.url || '').split('?')[0].split('/').pop() || '';
    const slug = slugify(decodeURIComponent(String(rawSlug)));

    if (!slug) {
      return sendJson(res, 400, { error: 'Invalid article slug.' });
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('blog_posts')
      .select(PUBLIC_POST_COLUMNS)
      .eq('slug', slug)
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${nowIso}`)
      .maybeSingle();

    if (error) {
      return sendJson(res, 500, { error: 'Failed to load article.' });
    }

    if (!data) {
      return sendJson(res, 404, { error: 'Article not found.' }, { 'Cache-Control': 'no-store' });
    }

    return sendJson(
      res,
      200,
      { post: data },
      { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
    );
  } catch {
    return sendJson(res, 500, { error: 'Unexpected server error.' });
  }
}
