async function parseJsonResponse(res) {
  const contentType = res.headers?.get?.('content-type') || '';
  let body;
  let parseFailed = false;
  try {
    body = await res.json();
  } catch {
    parseFailed = true;
    body = null;
  }
  if (!res.ok) {
    const err = new Error(body?.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }
  if (parseFailed || body === null) {
    const err = new Error(
      contentType.includes('text/html')
        ? 'API route returned HTML instead of JSON.'
        : 'Received an invalid JSON response from the server.'
    );
    err.status = 502;
    throw err;
  }
  return body;
}

export async function fetchPublishedPosts({ category = 'All', featured = false, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (featured) params.set('featured', 'true');
  if (limit) params.set('limit', String(limit));

  const qs = params.toString();
  const res = await fetch(`/api/blog${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.posts) ? data.posts : [];
}

export async function fetchPublishedPostBySlug(slug) {
  const clean = encodeURIComponent(String(slug || '').trim().toLowerCase());
  const res = await fetch(`/api/blog/${clean}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) {
    return null;
  }
  const data = await parseJsonResponse(res);
  return data?.post || null;
}

export async function checkAdminBlogSession() {
  const res = await fetch('/api/admin/blog/login', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse(res);
}

export async function loginAdminBlog(password) {
  const res = await fetch('/api/admin/blog/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  });
  return parseJsonResponse(res);
}

export async function logoutAdminBlog() {
  const res = await fetch('/api/admin/blog/login', {
    method: 'DELETE',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse(res);
}

export async function fetchAdminBlogPosts() {
  const res = await fetch('/api/admin/blog/posts', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.posts) ? data.posts : [];
}

export async function createAdminBlogPost(payload) {
  const res = await fetch('/api/admin/blog/posts', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse(res);
  return data?.post || null;
}

export async function updateAdminBlogPost(id, payload) {
  const res = await fetch(`/api/admin/blog/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse(res);
  return data?.post || null;
}

export async function deleteAdminBlogPost(id) {
  const res = await fetch(`/api/admin/blog/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse(res);
}
