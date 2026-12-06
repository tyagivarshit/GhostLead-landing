/**
 * Helpers for normalizing and rendering Live Sandbox email finder responses,
 * ensuring catch-all and risky domains surface at most a single top candidate
 * email address alongside clear risk status indicators.
 */

const CATCH_ALL_VALUES = new Set(['catch_all', 'catch-all', 'catchall']);
const RISKY_VALUES = new Set(['risky']);

/**
 * Classifies an email finder API response into mutually exclusive UI states.
 */
export function classifyEmailDeliverability(result) {
  const deliverability = String(result?.deliverability || '').trim().toLowerCase();
  const status = String(result?.status || '').trim().toLowerCase();

  const isCatchAll =
    CATCH_ALL_VALUES.has(deliverability) ||
    CATCH_ALL_VALUES.has(status) ||
    Boolean(result?.isCatchAll || result?.catchAll);

  const isRisky =
    RISKY_VALUES.has(deliverability) ||
    RISKY_VALUES.has(status) ||
    Boolean(result?.isRisky || result?.risky);

  const isCatchAllOrRisky = isCatchAll || isRisky;
  const verification = String(result?.verification || '').trim().toLowerCase();
  const isPatternOnly = verification === 'pattern_only';
  const hasCandidate = Boolean(
    result?.email ||
      (Array.isArray(result?.candidates) && result.candidates.length > 0)
  );
  const isDeliverable = Boolean(
    result?.found && result?.email && !isCatchAllOrRisky && !isPatternOnly
  );
  const isLiveVerified = Boolean(isDeliverable && verification === 'smtp_live');
  const isUndeliverable =
    !isPatternOnly && !isCatchAllOrRisky && !isDeliverable && !result?.found && !hasCandidate;

  return {
    isCatchAll,
    isRisky,
    isCatchAllOrRisky,
    isPatternOnly,
    isDeliverable,
    isLiveVerified,
    isUndeliverable,
  };
}

/**
 * Builds at most one deterministic top candidate email address and pattern
 * from a contact name and corporate domain.
 */
export function buildSingleTopCandidate(fullName, domain, preferredPattern = '') {
  const cleanDomain = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^@/, '')
    .split('/')[0];

  const tokens = String(fullName || '')
    .trim()
    .split(/\s+/)
    .map((part) => part.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  if (!cleanDomain || tokens.length === 0) {
    return { email: '', pattern: '' };
  }

  const first = tokens[0];
  const last = tokens.length > 1 ? tokens[tokens.length - 1] : '';
  const normalizedPattern = String(preferredPattern || '').trim().toLowerCase();

  if (!last) {
    return { email: `${first}@${cleanDomain}`, pattern: 'first' };
  }

  const firstInitial = first[0];
  switch (normalizedPattern) {
    case 'first.last':
      return { email: `${first}.${last}@${cleanDomain}`, pattern: 'first.last' };
    case 'firstlast':
      return { email: `${first}${last}@${cleanDomain}`, pattern: 'firstlast' };
    case 'first_last':
      return { email: `${first}_${last}@${cleanDomain}`, pattern: 'first_last' };
    case 'flast':
      return { email: `${firstInitial}${last}@${cleanDomain}`, pattern: 'flast' };
    case 'f.last':
      return { email: `${firstInitial}.${last}@${cleanDomain}`, pattern: 'f.last' };
    case 'last':
      return { email: `${last}@${cleanDomain}`, pattern: 'last' };
    case 'first':
    default:
      return { email: `${first}@${cleanDomain}`, pattern: 'first' };
  }
}

function readCandidateEntry(entry) {
  if (!entry) return { email: '', pattern: '' };
  if (typeof entry === 'string') {
    return { email: entry.trim(), pattern: '' };
  }
  if (typeof entry === 'object') {
    return {
      email: typeof entry.email === 'string' ? entry.email.trim() : '',
      pattern: String(entry.pattern || entry.tag || entry.type || '').trim(),
    };
  }
  return { email: '', pattern: '' };
}

/**
 * Extracts at most a single top candidate email and pattern from an API result,
 * falling back to the single top pattern when the API omits the address on
 * catch-all or risky domains.
 */
export function extractSingleTopCandidate(result, fallbackName = '', fallbackDomain = '') {
  const resultPattern = typeof result?.pattern === 'string' ? result.pattern.trim() : '';

  const directSources = [
    result?.email,
    result?.candidateEmail,
    result?.topCandidate,
    result?.candidate,
    Array.isArray(result?.candidates) && result.candidates.length > 0 ? result.candidates[0] : null,
  ];

  for (const source of directSources) {
    const parsed = readCandidateEntry(source);
    if (parsed.email) {
      return {
        email: parsed.email,
        pattern: parsed.pattern || resultPattern || '',
      };
    }
  }

  return buildSingleTopCandidate(
    result?.fullName || fallbackName,
    result?.domain || fallbackDomain,
    resultPattern
  );
}

/**
 * Normalizes a `/api/public/find-email` payload for the unauthenticated sandbox
 * so catch-all/risky responses always keep at most one top candidate pattern.
 */
export function normalizeFindEmailResult(data, fallbackName = '', fallbackDomain = '') {
  if (!data || typeof data !== 'object' || !data.ok) {
    return data;
  }

  const fullName = String(data.fullName || fallbackName || '').trim();
  const domain = String(data.domain || fallbackDomain || '').trim();
  const isPatternOnly =
    String(data.verification || '').trim().toLowerCase() === 'pattern_only';
  const { isCatchAll, isRisky, isCatchAllOrRisky } = classifyEmailDeliverability(data);

  if (!isCatchAllOrRisky || isPatternOnly) {
    const clean = {
      ...data,
      fullName,
      domain,
    };
    if (
      !isPatternOnly &&
      String(data.deliverability || '').trim().toLowerCase() === 'undeliverable'
    ) {
      clean.found = false;
      clean.email = null;
      clean.pattern = null;
      clean.candidates = [];
      if (Array.isArray(data.patternOrder)) {
        clean.patternOrder = [...data.patternOrder];
      }
      return clean;
    }
    if (Array.isArray(data.candidates)) {
      clean.candidates = [...data.candidates];
    }
    if (Array.isArray(data.patternOrder)) {
      clean.patternOrder = [...data.patternOrder];
    }
    return clean;
  }

  const topCandidate = extractSingleTopCandidate(data, fullName, domain);
  const deliverability = isCatchAll ? 'catch_all' : isRisky ? 'risky' : data.deliverability;

  const normalized = {
    ok: true,
    found: Boolean(data.found),
    email: topCandidate.email || null,
    pattern: topCandidate.pattern || null,
    deliverability,
    fullName,
    domain,
  };

  if (data.status !== undefined) {
    normalized.status = data.status;
  }
  if (data.verification !== undefined) {
    normalized.verification = data.verification;
  }
  if (data.isCatchAll !== undefined || data.catchAll !== undefined) {
    normalized.isCatchAll = Boolean(data.isCatchAll || data.catchAll || isCatchAll);
  }
  if (data.isRisky !== undefined || data.risky !== undefined) {
    normalized.isRisky = Boolean(data.isRisky || data.risky || isRisky);
  }
  if (Array.isArray(data.candidates)) {
    normalized.candidates = topCandidate.email
      ? [{ email: topCandidate.email, ...(topCandidate.pattern ? { pattern: topCandidate.pattern } : {}) }]
      : [];
  }

  return normalized;
}

export const PATTERN_ONLY_LABEL = 'Likely patterns (not verified)';
export const PATTERN_ONLY_NOTE =
  'We show the most common email formats for this company. We have not confirmed these addresses exist.';

export const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export const SANDBOX_MAX_CHECKS = 5;

export const SANDBOX_MESSAGES = {
  UNAVAILABLE: 'Security check unavailable right now',
  CHALLENGE_FAILED: 'Security check failed. Please try again.',
  SANDBOX_UNAVAILABLE: 'Sandbox is busy right now. Please try again in a few minutes.',
  QUOTA_EXCEEDED:
    'You have used your 5 free checks in the last 24 hours. Come back later or sign up for full access.',
  RATE_LIMITED: 'Rate limit exceeded. Please wait a few moments before trying again.',
};

/**
 * Computes the updated sandbox checks count (0..maxChecks) using the server's
 * remaining/used quota fields when available, falling back to incrementing
 * the in-memory count.
 */
export function computeSandboxChecksCount(
  data,
  currentCount = 0,
  maxChecks = SANDBOX_MAX_CHECKS
) {
  const safeCurrent = Math.max(0, Math.min(maxChecks, Number(currentCount) || 0));

  const usedCandidates = [data?.quota?.used, data?.used, data?.checksUsed];
  for (const val of usedCandidates) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.max(0, Math.min(maxChecks, Math.round(val)));
    }
  }

  const remainingCandidates = [
    data?.quota?.remaining,
    data?.remaining,
    data?.checksRemaining,
    data?.quotaRemaining,
  ];
  for (const val of remainingCandidates) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.max(0, Math.min(maxChecks, maxChecks - Math.round(val)));
    }
  }

  if (data?.error === 'quota_exceeded') {
    return maxChecks;
  }

  return Math.min(maxChecks, safeCurrent + 1);
}

/**
 * Creates a Turnstile widget controller for invisible/managed explicit execution:
 * renders on first submit, produces a fresh single-use token per submit, and resets
 * the widget after each request.
 */
export function createTurnstileController({
  getSiteKey,
  loadScript,
  getContainer,
  timeoutMs = 30000,
}) {
  let widgetId = null;
  let pending = null;

  const makeError = (message, code) => {
    const err = new Error(message);
    err.code = code;
    return err;
  };

  const clearPending = () => {
    if (pending?.timerId) {
      clearTimeout(pending.timerId);
    }
    pending = null;
  };

  const settlePendingError = (message, code = 'challenge_failed') => {
    if (!pending) return;
    const { reject } = pending;
    clearPending();
    reject(makeError(message, code));
  };

  const reset = (turnstileApi) => {
    const api =
      turnstileApi ||
      (typeof window !== 'undefined' ? window.turnstile : null);
    if (api && widgetId !== null && widgetId !== undefined) {
      try {
        api.reset(widgetId);
      } catch {
        // ignore reset errors if widget was already removed
      }
    }
  };

  const remove = (turnstileApi) => {
    clearPending();
    const api =
      turnstileApi ||
      (typeof window !== 'undefined' ? window.turnstile : null);
    if (
      api &&
      widgetId !== null &&
      widgetId !== undefined &&
      typeof api.remove === 'function'
    ) {
      try {
        api.remove(widgetId);
      } catch {
        // ignore remove errors
      }
    }
    widgetId = null;
  };

  const execute = async () => {
    const siteKey = String(getSiteKey?.() || '').trim();
    if (!siteKey) {
      throw makeError(SANDBOX_MESSAGES.UNAVAILABLE, 'missing_site_key');
    }

    let turnstile;
    try {
      turnstile = await loadScript();
    } catch {
      throw makeError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
    }

    const container = getContainer?.();
    if (!turnstile || !container) {
      throw makeError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
    }

    if (pending) {
      settlePendingError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
    }

    return new Promise((resolve, reject) => {
      const timerId = setTimeout(() => {
        settlePendingError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
        reset(turnstile);
      }, timeoutMs);

      pending = { resolve, reject, timerId };

      try {
        if (widgetId === null || widgetId === undefined) {
          widgetId = turnstile.render(container, {
            sitekey: siteKey,
            execution: 'execute',
            appearance: 'interaction-only',
            callback: (token) => {
              if (!pending) return;
              const { resolve: currentResolve, reject: currentReject } = pending;
              clearPending();
              if (!token) {
                currentReject(
                  makeError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed')
                );
                return;
              }
              currentResolve(token);
            },
            'error-callback': () => {
              settlePendingError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
            },
            'expired-callback': () => {
              settlePendingError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
            },
          });
        }

        turnstile.execute(widgetId ?? container);
      } catch {
        settlePendingError(SANDBOX_MESSAGES.CHALLENGE_FAILED, 'challenge_failed');
      }
    });
  };

  return {
    execute,
    reset,
    remove,
    getWidgetId: () => widgetId,
  };
}

/**
 * Returns honest UI labels and explanatory notes for a normalized find-email response.
 */
export function getFindEmailPresentation(result) {
  const verification = String(result?.verification || '').trim().toLowerCase();
  const isPatternOnly = verification === 'pattern_only';

  if (isPatternOnly) {
    return {
      isPatternOnly: true,
      isLiveVerified: false,
      badgeLabel: PATTERN_ONLY_LABEL,
      sectionLabel: PATTERN_ONLY_LABEL,
      note: PATTERN_ONLY_NOTE,
      footerHeadline: 'Pattern suggestion only.',
      footerBody:
        'These are common email formats for this company. Use the Chrome extension or dashboard to verify contacts before you send.',
    };
  }

  const { isCatchAllOrRisky, isDeliverable, isLiveVerified } =
    classifyEmailDeliverability(result);

  if (isDeliverable && isLiveVerified) {
    return {
      isPatternOnly: false,
      isLiveVerified: true,
      badgeLabel: 'Live Verified',
      sectionLabel: 'Verified Business Email',
      note: '',
      footerHeadline: 'Mailbox confirmed active via live mail-server check.',
      footerBody: 'Export verified leads directly inside the GhostLead Dashboard & Chrome Extension.',
    };
  }

  if (isDeliverable) {
    return {
      isPatternOnly: false,
      isLiveVerified: false,
      badgeLabel: 'Candidate Pattern',
      sectionLabel: 'Suggested Email Pattern',
      note: '',
      footerHeadline: 'Pattern match generated from company format signals.',
      footerBody: 'Export enriched leads directly inside the GhostLead Dashboard & Chrome Extension.',
    };
  }

  if (isCatchAllOrRisky) {
    return {
      isPatternOnly: false,
      isLiveVerified: false,
      badgeLabel: 'Catch-All / Risky',
      sectionLabel: 'Top Candidate Email',
      note: '',
      footerHeadline: 'Catch-all & risky domains require deep verification.',
      footerBody:
        "Use GhostLead's multi-signal scoring engine to safely verify and export contacts on catch-all servers.",
    };
  }

  return {
    isPatternOnly: false,
    isLiveVerified: false,
    badgeLabel: 'Not found / Undeliverable',
    sectionLabel: 'Not found / Undeliverable',
    note: '',
    footerHeadline: 'GhostLead protects your domain reputation.',
    footerBody:
      'Dead and undeliverable mailboxes never consume your sending credits or trigger ISP bounce penalties.',
  };
}
