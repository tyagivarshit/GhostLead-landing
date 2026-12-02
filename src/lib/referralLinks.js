const ATTRIBUTION_PARAMS = ['ref', 'promo'];
const VALID_REFERRAL_CODE_REGEX = /^[A-Z0-9_-]{3,64}$/;

/**
 * Generates a branded GhostLead promo/referral code (`GHOSTLEAD` + zero-padded random digits)
 * using `crypto.getRandomValues` with a `Math.random` fallback.
 *
 * @param {number} [digitsCount=4]
 * @returns {string}
 */
export function generateGhostleadCode(digitsCount = 4) {
  const count = Number.isInteger(digitsCount) && digitsCount > 0 && digitsCount <= 8 ? digitsCount : 4;
  let digits = '';

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(count * 2);
    while (digits.length < count) {
      crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length && digits.length < count; i += 1) {
        // Rejection sampling (< 250) avoids modulo bias for base-10 digits
        if (buf[i] < 250) {
          digits += String(buf[i] % 10);
        }
      }
    }
  } else {
    for (let i = 0; i < count; i += 1) {
      digits += String(Math.floor(Math.random() * 10));
    }
  }

  return `GHOSTLEAD${digits.padStart(count, '0')}`;
}

/**
 * Shared helper that normalizes a code or extracts & normalizes a query parameter
 * (`ref` or `promo`) when a full URL or query string is provided.
 *
 * @param {string} input
 * @param {'ref' | 'promo'} paramName
 * @param {boolean} [fallbackToOtherParam=false]
 * @returns {string}
 */
function normalizeAttributionCode(input, paramName, fallbackToOtherParam = false) {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const hasProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const paramMatcher = /(?:^|[?&])(?:ref|promo)=/i;
  const paramBareMatcher = /^(?:ref|promo)=/i;
  const looksLikeUrlOrQuery =
    hasProtocol ||
    trimmed.startsWith('?') ||
    trimmed.startsWith('/') ||
    paramMatcher.test(trimmed) ||
    /[/?&=]/.test(trimmed);

  if (looksLikeUrlOrQuery) {
    try {
      let parsedUrl;
      if (hasProtocol) {
        parsedUrl = new URL(trimmed);
      } else if (trimmed.startsWith('?') || trimmed.startsWith('/')) {
        parsedUrl = new URL(trimmed, 'https://ghostlead.co');
      } else if (paramBareMatcher.test(trimmed) && !trimmed.includes('.')) {
        parsedUrl = new URL(`/?${trimmed}`, 'https://ghostlead.co');
      } else {
        parsedUrl = new URL(`https://${trimmed}`);
      }

      const paramsToCheck = fallbackToOtherParam
        ? [paramName, paramName === 'promo' ? 'ref' : 'promo']
        : [paramName];

      for (const targetParam of paramsToCheck) {
        let rawVal = parsedUrl.searchParams.get(targetParam);
        if (rawVal === null) {
          for (const [k, v] of parsedUrl.searchParams.entries()) {
            if (k.toLowerCase() === targetParam) {
              rawVal = v;
              break;
            }
          }
        }

        if (typeof rawVal === 'string' && rawVal.trim().length > 0) {
          const cleanVal = rawVal.trim();
          if (cleanVal !== trimmed && (/^[a-z][a-z0-9+.-]*:\/\//i.test(cleanVal) || /[/?&=]/.test(cleanVal))) {
            return normalizeAttributionCode(cleanVal, targetParam, fallbackToOtherParam);
          }
          return cleanVal.toUpperCase().slice(0, 64);
        }
      }

      if (fallbackToOtherParam) {
        const pathMatch = parsedUrl.pathname.match(/\/(?:promo|ref)\/([A-Za-z0-9_-]{3,64})\/?$/i);
        if (pathMatch && pathMatch[1]) {
          return pathMatch[1].toUpperCase().slice(0, 64);
        }
      }

      return '';
    } catch {
      return '';
    }
  }

  return trimmed.toUpperCase().slice(0, 64);
}

/**
 * Strips any `https://...`, domain, path, or `?promo=` / `?ref=` wrapper and returns
 * only the uppercase clean code (e.g., `GHOSTLEAD4829`).
 *
 * @param {string} codeOrUrl
 * @returns {string}
 */
export function extractCleanPromoCode(codeOrUrl) {
  return normalizeAttributionCode(codeOrUrl, 'promo', true);
}

/**
 * Normalizes a referral code or extracts & normalizes the `ref` query parameter
 * when a full referral URL (or query string) is provided.
 *
 * @param {string} input
 * @returns {string}
 */
export function normalizeReferralCode(input) {
  return normalizeAttributionCode(input, 'ref');
}

/**
 * Normalizes a creator/newsletter/admin promo code or extracts & normalizes the `promo`
 * query parameter when a full URL (or query string) is provided.
 *
 * @param {string} input
 * @returns {string}
 */
export function normalizePromoCode(input) {
  return normalizeAttributionCode(input, 'promo');
}

/**
 * Checks whether an input normalizes to a valid referral code.
 *
 * @param {string} input
 * @returns {boolean}
 */
export function isValidReferralCode(input) {
  const code = normalizeReferralCode(input);
  return VALID_REFERRAL_CODE_REGEX.test(code);
}

/**
 * Checks whether an input normalizes to a valid promo code.
 *
 * @param {string} input
 * @returns {boolean}
 */
export function isValidPromoCode(input) {
  const code = normalizePromoCode(input);
  return VALID_REFERRAL_CODE_REGEX.test(code);
}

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

  const normalizedRef = typeof rawRef === 'string' && rawRef.trim().length > 0 ? normalizeReferralCode(rawRef) : '';
  const ref = normalizedRef.length > 0 ? normalizedRef : null;
  const normalizedPromo = typeof rawPromo === 'string' && rawPromo.trim().length > 0 ? normalizePromoCode(rawPromo) : '';
  const promo = normalizedPromo.length > 0 ? normalizedPromo : null;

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

/**
 * Generates a deterministic, non-PII short referral code from a pre-booking email
 * so the visitor receives an instant shareable link without exposing their email in URLs.
 *
 * @param {string} email
 * @returns {string}
 */
export function generatePrebookingReferralCode(email) {
  if (typeof email !== 'string') return '';
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes('@')) return '';

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0);
  }

  const combined = ((h1 ^ h2) >>> 0) % 10000;
  return `GHOSTLEAD${String(combined).padStart(4, '0')}`;
}

/**
 * Builds a canonical shareable landing referral link (e.g. https://ghostlead.co/?ref=...).
 *
 * @param {string} code
 * @param {string} [baseUrl='https://ghostlead.co']
 * @returns {string}
 */
export function buildLandingReferralLink(code, baseUrl = 'https://ghostlead.co') {
  const cleanCode = normalizeReferralCode(code);
  const origin = typeof baseUrl === 'string' && baseUrl.trim().length > 0
    ? baseUrl.trim().replace(/\/+$/, '')
    : 'https://ghostlead.co';

  if (!cleanCode) {
    return origin;
  }

  return `${origin}/?ref=${encodeURIComponent(cleanCode)}`;
}

/**
 * Safely copies text to the clipboard using Navigator Clipboard API with a textarea fallback.
 *
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyTextToClipboard(text) {
  if (!text || typeof text !== 'string') return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
    if (typeof document !== 'undefined') {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.setAttribute('readonly', '');
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textArea);
      return Boolean(ok);
    }
  } catch {
    return false;
  }
  return false;
}
