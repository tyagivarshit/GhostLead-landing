const ATTRIBUTION_PARAMS = ['ref', 'promo'];

/**
 * Extracts non-empty `ref` and `promo` query parameters from a query string.
 *
 * @param {string} [search]
 * @returns {{ ref: string | null, promo: string | null }}
 */
export function extractAttributionParams(search) {
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';

  const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  const rawRef = params.get('ref');
  const rawPromo = params.get('promo');

  const ref = typeof rawRef === 'string' && rawRef.trim().length > 0 ? rawRef.trim() : null;
  const promo = typeof rawPromo === 'string' && rawPromo.trim().length > 0 ? rawPromo.trim() : null;

  return { ref, promo };
}

/**
 * Checks whether an href points to `/signup` or `app.ghostlead.co/signup`.
 *
 * @param {string} href
 * @returns {boolean}
 */
export function isSignupHref(href) {
  if (typeof href !== 'string') return false;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('mailto:') || trimmed.startsWith('javascript:')) {
    return false;
  }

  try {
    const parsed = new URL(trimmed, 'https://ghostlead.co');
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    if (path !== '/signup') {
      return false;
    }
    if (trimmed.startsWith('/')) {
      return true;
    }
    return parsed.hostname.toLowerCase() === 'app.ghostlead.co';
  } catch {
    return false;
  }
}

/**
 * Appends `ref` and `promo` query parameters from `search` (or `window.location.search`)
 * onto `targetUrl` without clobbering existing query parameters or hash fragments.
 *
 * @param {string} targetUrl
 * @param {string} [search]
 * @returns {string}
 */
export function appendAttributionParams(targetUrl, search) {
  if (typeof targetUrl !== 'string' || targetUrl.trim().length === 0) {
    return targetUrl;
  }

  const { ref, promo } = extractAttributionParams(search);
  if (!ref && !promo) {
    return targetUrl;
  }

  const isRelative = targetUrl.startsWith('/') || targetUrl.startsWith('#');
  const sentinelOrigin = 'https://ghostlead.invalid';

  try {
    const base = isRelative
      ? targetUrl.startsWith('#')
        ? `${sentinelOrigin}/${targetUrl}`
        : `${sentinelOrigin}${targetUrl}`
      : targetUrl;

    const url = new URL(base);

    for (const key of ATTRIBUTION_PARAMS) {
      const value = key === 'ref' ? ref : promo;
      if (value && !url.searchParams.has(key)) {
        url.searchParams.set(key, value);
      }
    }

    if (isRelative) {
      return `${url.pathname}${url.search}${url.hash}`;
    }

    return url.toString();
  } catch {
    return targetUrl;
  }
}

/**
 * Builds a signup URL (defaults to `https://app.ghostlead.co/signup`) with
 * `?ref=` and `?promo=` forwarded when present in the current landing URL.
 *
 * @param {string} [baseSignupUrl='https://app.ghostlead.co/signup']
 * @param {string} [search]
 * @returns {string}
 */
export function getSignupUrl(baseSignupUrl = 'https://app.ghostlead.co/signup', search) {
  return appendAttributionParams(baseSignupUrl, search);
}
