import { useState, useEffect, useRef } from 'react';
import { getApiBaseUrl } from './ltdReservation.js';
import { WAVE_SCHEDULE } from './pricingPlans.js';

/**
 * Checks whether waitlist stats polling is enabled.
 * Defaults to false when unset; only the exact string 'true' enables it.
 *
 * @param {Record<string, any>} [customEnv]
 * @returns {boolean}
 */
export function isWaitlistStatsEnabled(customEnv) {
  const env =
    customEnv ||
    (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}) ||
    (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env ? globalThis.process.env : {});

  return env.VITE_WAITLIST_STATS_ENABLED === 'true';
}

/**
 * Parses and normalizes raw JSON data from GET /billing/waitlist-stats.
 * Supports snake_case and camelCase payloads.
 *
 * @param {Record<string, any>} [data]
 * @returns {{
 *   totalReserved: number | null,
 *   totalCap: number | null,
 *   overflow: { open: boolean },
 *   tiers: {
 *     solo: { wave: number, remaining: number | null, closed: boolean },
 *     pro: { wave: number, remaining: number | null, closed: boolean },
 *     agency: { wave: number, remaining: number | null, closed: boolean }
 *   }
 * } | null}
 */
export function parseWaitlistStats(data) {
  if (!data || typeof data !== 'object') return null;

  const rawTiers = data.tiers && typeof data.tiers === 'object' ? data.tiers : data;
  const rawSolo = rawTiers.solo || {};
  const rawPro = rawTiers.pro || {};
  const rawAgency = rawTiers.agency || {};

  const totalReserved =
    typeof data.totalReserved === 'number'
      ? data.totalReserved
      : typeof data.total_reserved === 'number'
      ? data.total_reserved
      : typeof data.reserved === 'number'
      ? data.reserved
      : typeof data.totals?.reserved === 'number'
      ? data.totals.reserved
      : null;

  const totalCap =
    typeof data.totalCap === 'number'
      ? data.totalCap
      : typeof data.total_cap === 'number'
      ? data.total_cap
      : typeof data.cap === 'number'
      ? data.cap
      : typeof data.totals?.cap === 'number'
      ? data.totals.cap
      : null;

  const overflowObj = data.overflow;
  const overflowOpen = Boolean(
    typeof overflowObj === 'boolean'
      ? overflowObj
      : overflowObj && typeof overflowObj === 'object'
      ? overflowObj.open ?? overflowObj.is_open ?? false
      : data.overflowOpen ?? false
  );

  const normalizeTierStats = (t) => {
    if (!t || typeof t !== 'object') return { wave: 1, remaining: null, closed: false };
    const rawWave = t.wave ?? t.activeWave ?? t.active_wave ?? 1;
    const waveNum = Number(rawWave);
    const wave = !Number.isNaN(waveNum) && waveNum >= 1 ? waveNum : 1;
    const remainingVal = t.remaining ?? t.waveRemaining ?? t.wave_remaining;
    const remaining = typeof remainingVal === 'number' && !Number.isNaN(remainingVal) ? remainingVal : null;
    const closed = Boolean(t.closed ?? t.isClosed ?? t.is_closed ?? false);

    return {
      wave,
      remaining,
      closed,
    };
  };

  const solo = normalizeTierStats(rawSolo);
  const pro = normalizeTierStats(rawPro);
  const agency = normalizeTierStats(rawAgency);

  // If there are zero numbers across totals and tier remainings, consider stats invalid/failing
  if (
    totalReserved === null &&
    totalCap === null &&
    solo.remaining === null &&
    pro.remaining === null &&
    agency.remaining === null
  ) {
    return null;
  }

  return {
    totalReserved,
    totalCap,
    overflow: {
      open: overflowOpen,
    },
    tiers: {
      solo,
      pro,
      agency,
    },
  };
}

/**
 * Fetches waitlist stats from GET {API}/billing/waitlist-stats.
 * Uses 8-second client timeout. Never logs PII or errors.
 *
 * @param {{
 *   apiBaseUrl?: string,
 *   fetchFn?: typeof fetch,
 *   timeoutMs?: number
 * }} [options]
 * @returns {Promise<ReturnType<typeof parseWaitlistStats>>}
 */
export async function fetchWaitlistStats({
  apiBaseUrl,
  fetchFn = (typeof fetch !== 'undefined' ? fetch : undefined),
  timeoutMs = 8000,
} = {}) {
  if (typeof fetchFn !== 'function') {
    return null;
  }

  const baseUrl = String(apiBaseUrl || getApiBaseUrl()).trim().replace(/\/+$/, '');
  const endpoint = `${baseUrl}/billing/waitlist-stats`;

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
    const res = await fetchFn(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller ? controller.signal : undefined,
    });

    if (res.status !== 200) {
      return null;
    }

    const data = await res.json();
    return parseWaitlistStats(data);
  } catch {
    return null;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Returns active wave price and anchor for a tier from WAVE_SCHEDULE in pricingPlans.js.
 * Single source of truth.
 *
 * @param {'solo' | 'pro' | 'agency'} tierKey
 * @param {number} [wave]
 * @returns {{ price: number | null, anchor: number }}
 */
export function getTierWavePrice(tierKey, wave = 1) {
  const cleanKey = String(tierKey || '').toLowerCase();
  const waveKey = wave === 2 ? 'wave2' : wave === 3 ? 'wave3' : 'wave1';
  const schedule = WAVE_SCHEDULE[waveKey] || WAVE_SCHEDULE.wave1;
  const tierData = schedule[cleanKey] || WAVE_SCHEDULE.wave1[cleanKey] || { price: 139, anchor: 349 };

  return {
    price: tierData.price,
    anchor: tierData.anchor,
  };
}

/**
 * React hook to poll GET /billing/waitlist-stats:
 * - 8 second timeout
 * - refreshes at most every 30 seconds
 * - paused while tab is hidden
 * - returns null if stats fail, hiding numbers
 *
 * @param {{
 *   isEnabled: boolean,
 *   apiBaseUrl?: string,
 *   fetchFn?: typeof fetch,
 *   pollIntervalMs?: number,
 *   timeoutMs?: number
 * }} options
 */
export function useWaitlistStats({
  isEnabled = false,
  apiBaseUrl,
  fetchFn,
  pollIntervalMs = 30000,
  timeoutMs = 8000,
}) {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const lastFetchRef = useRef(0);

  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    let isMounted = true;
    let timerId = null;

    const performFetch = async () => {
      // Pause while tab is hidden
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }

      const now = Date.now();
      lastFetchRef.current = now;
      setIsLoading(true);

      const parsed = await fetchWaitlistStats({
        apiBaseUrl,
        fetchFn,
        timeoutMs,
      });

      if (isMounted) {
        setStats(parsed);
        setIsLoading(false);
      }
    };

    // Initial fetch
    performFetch();

    // 30s interval polling
    timerId = setInterval(() => {
      performFetch();
    }, pollIntervalMs);

    // Visibility change handler: refresh when tab becomes visible if >= 30s elapsed
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastFetchRef.current;
        if (elapsed >= pollIntervalMs) {
          performFetch();
        }
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      isMounted = false;
      if (timerId) clearInterval(timerId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [isEnabled, apiBaseUrl, fetchFn, pollIntervalMs, timeoutMs]);

  return {
    stats: isEnabled ? stats : null,
    isLoading: isEnabled ? isLoading : false,
  };
}
