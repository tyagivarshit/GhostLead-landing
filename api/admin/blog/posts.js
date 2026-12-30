import { readJsonBody, requireAdmin, sendJson } from '../../_lib/blogAuth.js';
import { getAdminSupabaseClient } from '../../_lib/supabaseAdmin.js';
import { PUBLIC_POST_COLUMNS, validateBlogPostInput } from '../../_lib/blogValidation.js';

export default async function handler(req, res) {
  const noStore = { 'Cache-Control': 'no-store' };
  const session = requireAdmin(req, res);
  if (!session) return;

  const supabase = getAdminSupabaseClient();
  if (!supabase) {
    return sendJson(
      res,
      503,
      { error: 'SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL is not configured.' },
      noStore
    );
  }

  if (req.method === 'GET') {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select(PUBLIC_POST_COLUMNS)
        .order('updated_at', { ascending: false });

      if (error) {
        return sendJson(res, 500, { error: error.message || 'Failed to list posts.' }, noStore);
      }

      return sendJson(res, 200, { posts: data || [] }, noStore);
    } catch {
      return sendJson(res, 500, { error: 'Unexpected server error.' }, noStore);
    }
  }

  if (req.method === 'POST') {
    try {
      const rawBody = await readJsonBody(req);
      const validation = validateBlogPostInput(rawBody, { partial: false });
      if (!validation.valid) {
        return sendJson(res, 400, { error: validation.error }, noStore);
      }

      const { data, error } = await supabase
        .from('blog_posts')
        .insert([validation.data])
        .select(PUBLIC_POST_COLUMNS)
        .single();

      if (error) {
        if (error.code === '23505') {
          return sendJson(
            res,
            409,
            { error: 'An article with this slug already exists. Choose a unique URL slug.' },
            noStore
          );
        }
        return sendJson(res, 500, { error: error.message || 'Failed to create post.' }, noStore);
      }

      return sendJson(res, 201, { post: data }, noStore);
    } catch (err) {
      return sendJson(
        res,
        400,
        { error: err instanceof Error ? err.message : 'Invalid request payload.' },
        noStore
      );
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return sendJson(res, 405, { error: 'Method not allowed.' }, noStore);
}
