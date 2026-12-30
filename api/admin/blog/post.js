import { readJsonBody, requireAdmin, sendJson } from '../../_lib/blogAuth.js';
import { getAdminSupabaseClient } from '../../_lib/supabaseAdmin.js';
import { isValidUuid, PUBLIC_POST_COLUMNS, validateBlogPostInput } from '../../_lib/blogValidation.js';

function extractIdFromRequest(req) {
  const queryId = req.query?.id;
  if (queryId !== undefined) {
    return Array.isArray(queryId) ? queryId[0] : queryId;
  }

  const parsedUrl = new URL(req.url || '/', 'https://ghostlead.co');
  const paramId = parsedUrl.searchParams.get('id');
  if (paramId !== null) {
    return paramId;
  }

  const pathMatch = parsedUrl.pathname.match(/^\/api\/admin\/blog\/posts\/([^/]+)\/?$/);
  if (pathMatch) {
    return pathMatch[1];
  }

  return '';
}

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

  const rawId = extractIdFromRequest(req);
  const id = String(rawId).trim();

  if (!isValidUuid(id)) {
    return sendJson(res, 400, { error: 'Invalid post ID.' }, noStore);
  }

  if (req.method === 'GET') {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select(PUBLIC_POST_COLUMNS)
        .eq('id', id)
        .maybeSingle();

      if (error) {
        return sendJson(res, 500, { error: error.message || 'Failed to fetch post.' }, noStore);
      }
      if (!data) {
        return sendJson(res, 404, { error: 'Post not found.' }, noStore);
      }
      return sendJson(res, 200, { post: data }, noStore);
    } catch {
      return sendJson(res, 500, { error: 'Unexpected server error.' }, noStore);
    }
  }

  if (req.method === 'PATCH' || req.method === 'PUT') {
    try {
      const rawBody = await readJsonBody(req);
      const validation = validateBlogPostInput(rawBody, { partial: req.method === 'PATCH' });
      if (!validation.valid) {
        return sendJson(res, 400, { error: validation.error }, noStore);
      }

      if (Object.keys(validation.data).length === 0) {
        return sendJson(res, 400, { error: 'No fields provided to update.' }, noStore);
      }

      const { data, error } = await supabase
        .from('blog_posts')
        .update(validation.data)
        .eq('id', id)
        .select(PUBLIC_POST_COLUMNS)
        .maybeSingle();

      if (error) {
        if (error.code === '23505') {
          return sendJson(
            res,
            409,
            { error: 'Another article already uses this slug.' },
            noStore
          );
        }
        return sendJson(res, 500, { error: error.message || 'Failed to update post.' }, noStore);
      }

      if (!data) {
        return sendJson(res, 404, { error: 'Post not found.' }, noStore);
      }

      return sendJson(res, 200, { post: data }, noStore);
    } catch (err) {
      return sendJson(
        res,
        400,
        { error: err instanceof Error ? err.message : 'Invalid request payload.' },
        noStore
      );
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .delete()
        .eq('id', id)
        .select('id')
        .maybeSingle();

      if (error) {
        return sendJson(res, 500, { error: error.message || 'Failed to delete post.' }, noStore);
      }
      if (!data) {
        return sendJson(res, 404, { error: 'Post not found.' }, noStore);
      }
      return sendJson(res, 200, { deleted: true, id: data.id }, noStore);
    } catch {
      return sendJson(res, 500, { error: 'Unexpected server error.' }, noStore);
    }
  }

  res.setHeader('Allow', 'GET, PATCH, PUT, DELETE');
  return sendJson(res, 405, { error: 'Method not allowed.' }, noStore);
}
