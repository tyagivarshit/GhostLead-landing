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
  const isDeliverable = Boolean(result?.found && result?.email && !isCatchAllOrRisky);
  const isUndeliverable = !isCatchAllOrRisky && !isDeliverable;

  return {
    isCatchAll,
    isRisky,
    isCatchAllOrRisky,
    isDeliverable,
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
  const { isCatchAll, isRisky, isCatchAllOrRisky } = classifyEmailDeliverability(data);

  if (!isCatchAllOrRisky) {
    const clean = {
      ...data,
      fullName,
      domain,
    };
    if (Array.isArray(clean.candidates)) {
      clean.candidates = clean.candidates.slice(0, 1);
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

/**
 * Returns honest UI labels and explanatory notes for a normalized find-email response.
 */
export function getFindEmailPresentation(result) {
  const verification = String(result?.verification || '').trim().toLowerCase();
  const isPatternOnly = verification === 'pattern_only';
  const { isCatchAllOrRisky, isDeliverable } = classifyEmailDeliverability(result);

  if (isDeliverable) {
    return {
      isPatternOnly,
      badgeLabel: isPatternOnly ? PATTERN_ONLY_LABEL : 'Candidate Pattern',
      sectionLabel: isPatternOnly ? PATTERN_ONLY_LABEL : 'Suggested Email Pattern',
      note: isPatternOnly ? PATTERN_ONLY_NOTE : '',
      footerHeadline: isPatternOnly
        ? 'Pattern-based suggestion only.'
        : 'Pattern match generated from company format signals.',
      footerBody: isPatternOnly
        ? 'We show the most common email formats for this company. Export enriched leads directly inside the GhostLead Dashboard & Chrome Extension.'
        : 'Export enriched leads directly inside the GhostLead Dashboard & Chrome Extension.',
    };
  }

  if (isCatchAllOrRisky) {
    return {
      isPatternOnly,
      badgeLabel: 'Catch-All / Risky',
      sectionLabel: isPatternOnly ? PATTERN_ONLY_LABEL : 'Top Candidate Email',
      note: isPatternOnly ? PATTERN_ONLY_NOTE : '',
      footerHeadline: 'Catch-all & risky domains require deep verification.',
      footerBody:
        "Use GhostLead's multi-signal scoring engine to safely verify and export contacts on catch-all servers.",
    };
  }

  return {
    isPatternOnly,
    badgeLabel: 'Not found / Undeliverable',
    sectionLabel: 'Not found / Undeliverable',
    note: '',
    footerHeadline: 'GhostLead protects your domain reputation.',
    footerBody:
      'Dead and undeliverable mailboxes never consume your sending credits or trigger ISP bounce penalties.',
  };
}
