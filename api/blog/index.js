import { sendJson } from '../_lib/blogAuth.js';
import { getPublicSupabaseClient } from '../_lib/supabaseAdmin.js';
import { BLOG_CATEGORIES, PUBLIC_LIST_COLUMNS } from '../_lib/blogValidation.js';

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
    const url = new URL(req.url || '/api/blog', 'https://ghostlead.co');
    const category = url.searchParams.get('category')?.trim() || '';
    const featured = url.searchParams.get('featured');
    const limitParam = Number(url.searchParams.get('limit') || '50');
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(100, Math.round(limitParam))) : 50;
    const nowIso = new Date().toISOString();

    let query = supabase
      .from('blog_posts')
      .select(PUBLIC_LIST_COLUMNS)
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${nowIso}`)
      .order('is_featured', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (category && category !== 'All') {
      if (!BLOG_CATEGORIES.includes(category)) {
        return sendJson(res, 400, { error: 'Invalid category filter.' });
      }
      query = query.eq('category', category);
    }

    if (featured === 'true') {
      query = query.eq('is_featured', true);
    }

    const { data, error } = await query;

    if (error) {
      return sendJson(res, 500, { error: 'Failed to load blog posts.' });
    }

    return sendJson(
      res,
      200,
      { posts: data || [] },
      { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
    );
  } catch {
    return sendJson(res, 500, { error: 'Unexpected server error.' });
  }
}
