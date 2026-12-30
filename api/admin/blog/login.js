import {
  clearSessionCookie,
  createSessionToken,
  getAuthenticatedSession,
  isAdminAuthConfigured,
  readJsonBody,
  sendJson,
  setSessionCookie,
  verifyAdminPassword,
} from '../../_lib/blogAuth.js';

export default async function handler(req, res) {
  const noStore = { 'Cache-Control': 'no-store' };

  if (req.method === 'GET') {
    const configured = isAdminAuthConfigured();
    const session = configured ? getAuthenticatedSession(req) : null;
    return sendJson(
      res,
      200,
      {
        configured,
        authenticated: Boolean(session),
      },
      noStore
    );
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(req, res);
    return sendJson(res, 200, { authenticated: false }, noStore);
  }

  if (req.method === 'POST') {
    if (!isAdminAuthConfigured()) {
      return sendJson(
        res,
        503,
        { error: 'ADMIN_BLOG_PASSWORD is not configured on the server.' },
        noStore
      );
    }

    try {
      const body = await readJsonBody(req, 16 * 1024);
      const password = typeof body?.password === 'string' ? body.password : '';

      if (!verifyAdminPassword(password)) {
        return sendJson(res, 401, { error: 'Invalid admin password.' }, noStore);
      }

      const token = createSessionToken();
      setSessionCookie(req, res, token);
      return sendJson(res, 200, { authenticated: true }, noStore);
    } catch {
      return sendJson(res, 400, { error: 'Invalid request body.' }, noStore);
    }
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return sendJson(res, 405, { error: 'Method not allowed.' }, noStore);
}
