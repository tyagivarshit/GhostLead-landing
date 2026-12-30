import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'gl_blog_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function sha256(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function getAdminPassword() {
  const pw = process.env.ADMIN_BLOG_PASSWORD;
  return typeof pw === 'string' && pw.length > 0 ? pw : '';
}

function getSessionSecret() {
  const explicitSecret = process.env.ADMIN_BLOG_SESSION_SECRET;
  if (typeof explicitSecret === 'string' && explicitSecret.length >= 16) {
    return explicitSecret;
  }
  const pw = getAdminPassword();
  if (!pw) return '';
  return crypto
    .createHmac('sha256', pw)
    .update('ghostlead:blog:admin:session:key:v1', 'utf8')
    .digest('hex');
}

export function isAdminAuthConfigured() {
  return Boolean(getAdminPassword());
}

/**
 * Constant-time password verification using SHA-256 digests + crypto.timingSafeEqual.
 * Prevents both value and length timing side-channels.
 */
export function verifyAdminPassword(candidate) {
  const configured = getAdminPassword();
  if (!configured || typeof candidate !== 'string' || candidate.length === 0) {
    return false;
  }
  const expectedDigest = sha256(configured);
  const candidateDigest = sha256(candidate);
  return crypto.timingSafeEqual(expectedDigest, candidateDigest);
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input) {
  const padded = String(input).replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signPayload(encodedPayload, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload, 'utf8')
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function createSessionToken(nowMs = Date.now()) {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('ADMIN_BLOG_PASSWORD is not configured');
  }
  const iat = Math.floor(nowMs / 1000);
  const payload = {
    role: 'blog_admin',
    iat,
    exp: iat + SESSION_TTL_SECONDS,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signPayload(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token, nowMs = Date.now()) {
  const secret = getSessionSecret();
  if (!secret || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signPayload(encodedPayload, secret);
  const a = Buffer.from(expectedSig, 'utf8');
  const b = Buffer.from(providedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (!payload || payload.role !== 'blog_admin') return null;
    const nowSec = Math.floor(nowMs / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) return result;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }
  return result;
}

export function isSecureRequest(req) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
    return true;
  }
  const proto = req?.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return false;
}

export function buildSessionCookie(token, { secure = true, maxAge = SESSION_TTL_SECONDS } = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie({ secure = true } = {}) {
  return buildSessionCookie('', { secure, maxAge: 0 });
}

export function setSessionCookie(req, res, token) {
  const cookie = buildSessionCookie(token, { secure: isSecureRequest(req) });
  res.setHeader('Set-Cookie', cookie);
}

export function clearSessionCookie(req, res) {
  const cookie = buildClearSessionCookie({ secure: isSecureRequest(req) });
  res.setHeader('Set-Cookie', cookie);
}

export function getAuthenticatedSession(req) {
  const cookies = parseCookies(req?.headers?.cookie || '');
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireAdmin(req, res) {
  if (!isAdminAuthConfigured()) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Admin blog authentication is not configured on the server.' }));
    return null;
  }
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Unauthorized. Please sign in to manage blog posts.' }));
    return null;
  }
  return session;
}

export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(payload));
}

export async function readJsonBody(req, maxBytes = 1024 * 1024) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body.trim() ? JSON.parse(req.body) : {};
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}
