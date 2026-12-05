/**
 * LTD Reservation Service & Utilities
 * Handles communication with POST /billing/reserve-ltd behind a feature flag.
 */

import {
  normalizeReferralCode,
  normalizePromoCode,
  extractCleanPromoCode,
} from './referralLinks.js';

export const CONFIRMATION_MESSAGE =
  "Check your inbox: we're sending a confirmation email to this address";

export const SOLO_SOLD_OUT_MESSAGE =
  'Solo is sold out. Pro and Agency are still open.';

export const SOLD_OUT_MESSAGE =
  'This tier is sold out.';

export const RATE_LIMITED_MESSAGE =
  'Too many attempts, try again shortly.';

export const GENERIC_RETRY_MESSAGE =
  'Unable to complete reservation right now. Please try again shortly.';

export const INVALID_EMAIL_MESSAGE =
  'Please enter a valid work email address.';

export const INVALID_TIER_MESSAGE =
  'Please select a valid tier (Solo, Pro, or Agency).';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const ALLOWED_TIERS = new Set(['solo', 'pro', 'agency']);

/**
 * Checks whether the LTD reservation feature flag is enabled.
 * Defaults to false if undefined or not 'true'.
 *
 * @param {Record<string, any>} [customEnv]
 * @returns {boolean}
 */
export function isLtdReserveEnabled(customEnv) {
  const env =
    customEnv ||
    (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}) ||
    (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env ? globalThis.process.env : {});

  const flagVal = env.VITE_LTD_RESERVE_ENABLED ?? env.NEXT_PUBLIC_LTD_RESERVE_ENABLED;
  return String(flagVal || '').trim().toLowerCase() === 'true';
}

/**
 * Resolves the backend API base URL with safe fallback.
 *
 * @param {Record<string, any>} [customEnv]
 * @returns {string}
 */
export function getApiBaseUrl(customEnv) {
  const env =
    customEnv ||
    (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}) ||
    (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env ? globalThis.process.env : {});

  let url =
    env.VITE_API_BASE_URL ||
    env.NEXT_PUBLIC_API_BASE_URL ||
    env.VITE_BACKEND_URL ||
    'https://api.ghostlead.co';

  url = String(url).trim().replace(/\/+$/, '');

  const isProd = Boolean(
    env.PROD ||
    env.NODE_ENV === 'production' ||
    (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env && globalThis.process.env.NODE_ENV === 'production')
  );

  // HTTPS only in production builds
  if (isProd && url.startsWith('http://')) {
    url = url.replace(/^http:\/\//i, 'https://');
  }

  return url;
}

/**
 * Validates email format for client-side hint and pre-flight check.
 *
 * @param {string} email
 * @returns {boolean}
 */
export function validateEmailFormat(email) {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (clean.length === 0 || clean.length > 254) return false;
  return EMAIL_REGEX.test(clean);
}

/**
 * Normalizes tier to lowercase matching backend enum ('solo' | 'pro' | 'agency').
 *
 * @param {string} tier
 * @returns {string}
 */
export function normalizeTier(tier) {
  return typeof tier === 'string' ? tier.trim().toLowerCase() : '';
}

/**
 * Sends a reservation request to POST /billing/reserve-ltd.
 * Uses exact schema { email, tier } and 10-second client timeout.
 * Zero console logging, zero PII persistence.
 *
 * @param {{
 *   email: string,
 *   tier: string,
 *   apiBaseUrl?: string,
 *   fetchFn?: typeof fetch,
 *   timeoutMs?: number
 * }} params
 * @returns {Promise<{
 *   ok: boolean,
 *   type: 'success' | 'solo_sold_out' | 'sold_out' | 'validation_error' | 'rate_limited' | 'server_error' | 'timeout' | 'network_error' | 'unknown',
 *   message: string,
 *   status?: number
 * }>}
 */
export async function postBillingReserveLtd({
  email,
  tier,
  referralCode,
  promoCode,
  apiBaseUrl,
  fetchFn = (typeof fetch !== 'undefined' ? fetch : undefined),
  timeoutMs = 10000,
}) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedTier = normalizeTier(tier);
  const normalizedRef = normalizeReferralCode(referralCode) || extractCleanPromoCode(referralCode);
  const normalizedPromo = normalizePromoCode(promoCode) || extractCleanPromoCode(promoCode);

  if (!validateEmailFormat(normalizedEmail)) {
    return {
      ok: false,
      type: 'validation_error',
      message: INVALID_EMAIL_MESSAGE,
    };
  }

  if (!ALLOWED_TIERS.has(normalizedTier)) {
    return {
      ok: false,
      type: 'validation_error',
      message: INVALID_TIER_MESSAGE,
    };
  }

  const baseUrl = String(apiBaseUrl || getApiBaseUrl()).trim().replace(/\/+$/, '');
  const endpoint = `${baseUrl}/billing/reserve-ltd`;

  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      type: 'network_error',
      message: GENERIC_RETRY_MESSAGE,
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timeoutId = null;
  if (controller && timeoutMs > 0) {
    timeoutId = setTimeout(() => {
      try {
        controller.abort();
      } catch {
        // ignore
      }
    }, timeoutMs);
  }

  try {
    const payload = {
      email: normalizedEmail,
      tier: normalizedTier,
      ...(normalizedRef ? { referralCode: normalizedRef } : {}),
      ...(normalizedPromo ? { promoCode: normalizedPromo } : {}),
    };

    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined,
    });

    const status = res.status;
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (status === 200 && data && data.ok) {
      // Both created and already_reserved return ok: true.
      // Show exact same confirmation message saying confirmation email has been sent.
      // Do NOT expose tier_slot_number, slot_number, wave, or internal IDs.
      return {
        ok: true,
        type: 'success',
        message: CONFIRMATION_MESSAGE,
        status: 200,
      };
    }

    if (status === 409) {
      const errCode = data?.error;
      if (errCode === 'solo_sold_out') {
        return {
          ok: false,
          type: 'solo_sold_out',
          message: SOLO_SOLD_OUT_MESSAGE,
          status: 409,
        };
      }
      if (errCode === 'sold_out') {
        return {
          ok: false,
          type: 'sold_out',
          message: SOLD_OUT_MESSAGE,
          status: 409,
        };
      }
      return {
        ok: false,
        type: 'unknown',
        message: GENERIC_RETRY_MESSAGE,
        status: 409,
      };
    }

    if (status === 400) {
      const errCode = data?.error;
      if (errCode === 'invalid_email') {
        return {
          ok: false,
          type: 'validation_error',
          message: INVALID_EMAIL_MESSAGE,
          status: 400,
        };
      }
      if (errCode === 'invalid_tier') {
        return {
          ok: false,
          type: 'validation_error',
          message: INVALID_TIER_MESSAGE,
          status: 400,
        };
      }
      return {
        ok: false,
        type: 'validation_error',
        message: 'Invalid request. Please check your submission.',
        status: 400,
      };
    }

    if (status === 429) {
      return {
        ok: false,
        type: 'rate_limited',
        message: RATE_LIMITED_MESSAGE,
        status: 429,
      };
    }

    if (status >= 500 && status < 600) {
      return {
        ok: false,
        type: 'server_error',
        message: GENERIC_RETRY_MESSAGE,
        status,
      };
    }

    return {
      ok: false,
      type: 'unknown',
      message: GENERIC_RETRY_MESSAGE,
      status,
    };
  } catch (err) {
    const isTimeout = err && (err.name === 'AbortError' || String(err).includes('abort'));
    return {
      ok: false,
      type: isTimeout ? 'timeout' : 'network_error',
      message: GENERIC_RETRY_MESSAGE,
    };
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * High-level orchestration for submitting reservation or waitlist entry.
 * Routes to legacy supabase registration if flag is false, or POST /billing/reserve-ltd if true.
 *
 * @param {{
 *   email: string,
 *   tier: string,
 *   isEnabled?: boolean,
 *   legacyRegisterFn?: (email: string, tier: string) => Promise<{ success: boolean, isDuplicate?: boolean, error?: string }>,
 *   fetchFn?: typeof fetch,
 *   apiBaseUrl?: string,
 *   timeoutMs?: number
 * }} options
 */
export async function submitReservation({
  email,
  tier,
  referralCode,
  promoCode,
  isEnabled,
  legacyRegisterFn,
  fetchFn,
  apiBaseUrl,
  timeoutMs = 10000,
}) {
  const enabled = typeof isEnabled === 'boolean' ? isEnabled : isLtdReserveEnabled();
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedRef = normalizeReferralCode(referralCode) || extractCleanPromoCode(referralCode) || null;
  const normalizedPromo = normalizePromoCode(promoCode) || extractCleanPromoCode(promoCode) || null;

  // Both flag true and flag false require valid email format
  if (!validateEmailFormat(normalizedEmail)) {
    return {
      legacy: !enabled,
      ok: false,
      type: 'validation_error',
      message: INVALID_EMAIL_MESSAGE,
      error: INVALID_EMAIL_MESSAGE,
      appliedReferralCode: normalizedRef,
      appliedPromoCode: normalizedPromo,
    };
  }

  if (!enabled) {
    if (typeof legacyRegisterFn === 'function') {
      const legacyRes = await legacyRegisterFn(normalizedEmail, tier, normalizedRef || undefined, normalizedPromo || undefined);
      return {
        legacy: true,
        ok: Boolean(legacyRes?.success),
        isDuplicate: Boolean(legacyRes?.isDuplicate),
        error: legacyRes?.error || null,
        appliedReferralCode: normalizedRef,
        appliedPromoCode: normalizedPromo,
      };
    }
    return {
      legacy: true,
      ok: false,
      error: 'Legacy registration unavailable',
      appliedReferralCode: normalizedRef,
      appliedPromoCode: normalizedPromo,
    };
  }

  // Feature flag is true -> execute POST /billing/reserve-ltd
  const res = await postBillingReserveLtd({
    email: normalizedEmail,
    tier,
    referralCode: normalizedRef || undefined,
    promoCode: normalizedPromo || undefined,
    apiBaseUrl,
    fetchFn,
    timeoutMs,
  });

  return {
    legacy: false,
    ...res,
    appliedReferralCode: normalizedRef,
    appliedPromoCode: normalizedPromo,
  };
}
