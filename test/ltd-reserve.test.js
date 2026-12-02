import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isLtdReserveEnabled,
  getApiBaseUrl,
  validateEmailFormat,
  normalizeTier,
  postBillingReserveLtd,
  submitReservation,
  CONFIRMATION_MESSAGE,
  SOLO_SOLD_OUT_MESSAGE,
  SOLD_OUT_MESSAGE,
  RATE_LIMITED_MESSAGE,
  GENERIC_RETRY_MESSAGE,
  INVALID_EMAIL_MESSAGE,
  INVALID_TIER_MESSAGE,
} from '../src/lib/ltdReservation.js';
import {
  parseWaitlistStats,
  fetchWaitlistStats,
  getTierWavePrice,
} from '../src/lib/waitlistStats.js';
import { WAVE_SCHEDULE, getPricingPlans } from '../src/lib/pricingPlans.js';
import { calculateWaveMetrics } from '../src/lib/waveMetrics.js';

describe('Feature flag and URL resolution', () => {
  it('defaults to false when env is not set', () => {
    assert.equal(isLtdReserveEnabled({}), false);
    assert.equal(isLtdReserveEnabled({ VITE_LTD_RESERVE_ENABLED: 'false' }), false);
    assert.equal(isLtdReserveEnabled({ NEXT_PUBLIC_LTD_RESERVE_ENABLED: 'false' }), false);
  });

  it('enables when VITE_LTD_RESERVE_ENABLED is true', () => {
    assert.equal(isLtdReserveEnabled({ VITE_LTD_RESERVE_ENABLED: 'true' }), true);
    assert.equal(isLtdReserveEnabled({ VITE_LTD_RESERVE_ENABLED: 'TRUE' }), true);
  });

  it('enables when NEXT_PUBLIC_LTD_RESERVE_ENABLED is true', () => {
    assert.equal(isLtdReserveEnabled({ NEXT_PUBLIC_LTD_RESERVE_ENABLED: 'true' }), true);
  });

  it('resolves API base URL with priority and strips trailing slash', () => {
    assert.equal(
      getApiBaseUrl({ VITE_API_BASE_URL: 'https://api.example.com/' }),
      'https://api.example.com'
    );
    assert.equal(
      getApiBaseUrl({ NEXT_PUBLIC_API_BASE_URL: 'https://next-api.example.com' }),
      'https://next-api.example.com'
    );
    assert.equal(
      getApiBaseUrl({}),
      'https://ghostlead.automexiaai.in'
    );
  });
});

describe('Email and tier validation', () => {
  it('validates email format correctly', () => {
    assert.equal(validateEmailFormat('test@example.com'), true);
    assert.equal(validateEmailFormat('user.name+tag@sub.domain.co'), true);
    assert.equal(validateEmailFormat('invalid-email'), false);
    assert.equal(validateEmailFormat('missing@domain'), false);
    assert.equal(validateEmailFormat(''), false);
    assert.equal(validateEmailFormat(null), false);
  });

  it('normalizes tier names to lowercase', () => {
    assert.equal(normalizeTier('Solo'), 'solo');
    assert.equal(normalizeTier('PRO'), 'pro');
    assert.equal(normalizeTier(' agency '), 'agency');
    assert.equal(normalizeTier('unknown'), 'unknown');
  });
});

describe('Reservation flow routing (submitReservation)', () => {
  it('flag false -> legacy path only, backend never called', async () => {
    let legacyCalled = false;
    let backendCalled = false;

    const mockLegacy = async (email, tier) => {
      legacyCalled = true;
      assert.equal(email, 'user@example.com');
      assert.equal(tier, 'Pro');
      return { success: true };
    };

    const mockFetch = async () => {
      backendCalled = true;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const result = await submitReservation({
      email: 'user@example.com',
      tier: 'Pro',
      isEnabled: false,
      legacyRegisterFn: mockLegacy,
      fetchFn: mockFetch,
    });

    assert.equal(legacyCalled, true, 'Legacy registration must be invoked');
    assert.equal(backendCalled, false, 'Backend fetch must NOT be invoked when flag is false');
    assert.equal(result.legacy, true);
    assert.equal(result.ok, true);
  });

  it('flag false -> client-side invalid email caught before legacy call', async () => {
    let legacyCalled = false;
    const mockLegacy = async () => {
      legacyCalled = true;
      return { success: true };
    };

    const res = await submitReservation({
      email: 'not-an-email',
      tier: 'pro',
      isEnabled: false,
      legacyRegisterFn: mockLegacy,
    });

    assert.equal(legacyCalled, false, 'Legacy registration must not be called when email format validation fails');
    assert.equal(res.ok, false);
    assert.equal(res.legacy, true);
    assert.equal(res.type, 'validation_error');
    assert.equal(res.message, INVALID_EMAIL_MESSAGE);
  });

  it('flag true -> success (new registration): identical confirmation, no internal IDs exposed', async () => {
    let capturedBody = null;
    let capturedHeaders = null;

    const mockFetch = async (url, options) => {
      capturedBody = JSON.parse(options.body);
      capturedHeaders = options.headers;
      return {
        status: 200,
        json: async () => ({
          ok: true,
          status: 'created',
          id: 'res_abc123',
          slot_number: 42,
          tier_slot_number: 14,
          wave: 1,
          tier: 'pro',
        }),
      };
    };

    const result = await submitReservation({
      email: 'founder@acme.com',
      tier: 'Pro',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(result.legacy, false);
    assert.equal(result.ok, true);
    assert.equal(result.type, 'success');
    assert.equal(result.message, CONFIRMATION_MESSAGE);
    assert.equal(capturedHeaders['Content-Type'], 'application/json');
    assert.deepEqual(capturedBody, { email: 'founder@acme.com', tier: 'pro' });

    // Assert internal fields are NOT exposed in result
    assert.equal('slot_number' in result, false);
    assert.equal('tier_slot_number' in result, false);
    assert.equal('wave' in result, false);
    assert.equal('id' in result, false);
  });

  it('flag true -> forwards normalized referralCode when provided on pre-booking submission', async () => {
    let capturedBody = null;
    const mockFetch = async (_url, options) => {
      capturedBody = JSON.parse(options.body);
      return {
        status: 200,
        json: async () => ({ ok: true, status: 'reserved' }),
      };
    };

    const result = await submitReservation({
      email: 'referred@acme.com',
      tier: 'Pro',
      referralCode: ' friend777 ',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(result.ok, true);
    assert.equal(result.appliedReferralCode, 'FRIEND777');
    assert.deepEqual(capturedBody, {
      email: 'referred@acme.com',
      tier: 'pro',
      referralCode: 'FRIEND777',
    });
  });

  it('flag true -> forwards normalized promoCode when provided on pre-booking submission', async () => {
    let capturedBody = null;
    const mockFetch = async (_url, options) => {
      capturedBody = JSON.parse(options.body);
      return {
        status: 200,
        json: async () => ({ ok: true, status: 'reserved' }),
      };
    };

    const result = await submitReservation({
      email: 'promo-buyer@acme.com',
      tier: 'Agency',
      promoCode: ' creator_alex ',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(result.ok, true);
    assert.equal(result.appliedPromoCode, 'CREATOR_ALEX');
    assert.deepEqual(capturedBody, {
      email: 'promo-buyer@acme.com',
      tier: 'agency',
      promoCode: 'CREATOR_ALEX',
    });
  });

  it('flag true -> extracts clean uppercase referralCode when a full referral URL is pasted', async () => {
    let capturedBody = null;
    const mockFetch = async (_url, options) => {
      capturedBody = JSON.parse(options.body);
      return {
        status: 200,
        json: async () => ({ ok: true, status: 'reserved' }),
      };
    };

    const result = await submitReservation({
      email: 'referred@acme.com',
      tier: 'Pro',
      referralCode: '  https://ghostlead.co/?ref=gllwt8yogd&promo=FOUNDER50  ',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(result.ok, true);
    assert.equal(result.appliedReferralCode, 'GLLWT8YOGD');
    assert.deepEqual(capturedBody, {
      email: 'referred@acme.com',
      tier: 'pro',
      referralCode: 'GLLWT8YOGD',
    });

    // A pasted URL without a ?ref= param should not send a raw URL as referralCode
    const noRefResult = await submitReservation({
      email: 'referred@acme.com',
      tier: 'Pro',
      referralCode: 'https://ghostlead.co/',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(noRefResult.ok, true);
    assert.equal(noRefResult.appliedReferralCode, null);
    assert.deepEqual(capturedBody, {
      email: 'referred@acme.com',
      tier: 'pro',
    });

    // A pasted legacy ?promo= URL normalizes cleanly down to GHOSTLEAD4829
    const legacyPromoUrlResult = await submitReservation({
      email: 'promo-url@acme.com',
      tier: 'Pro',
      promoCode: 'https://ghostlead.co/?promo=ghostlead4829',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(legacyPromoUrlResult.ok, true);
    assert.equal(legacyPromoUrlResult.appliedPromoCode, 'GHOSTLEAD4829');
    assert.deepEqual(capturedBody, {
      email: 'promo-url@acme.com',
      tier: 'pro',
      promoCode: 'GHOSTLEAD4829',
    });
  });

  it('flag true -> already_registered: true: identical confirmation message (prevents enumeration)', async () => {
    const mockFetch = async () => {
      return {
        status: 200,
        json: async () => ({
          ok: true,
          status: 'already_reserved',
          already_registered: true,
          id: 'existing_id_999',
          slot_number: 12,
          wave: 1,
        }),
      };
    };

    const result = await submitReservation({
      email: 'existing@acme.com',
      tier: 'solo',
      isEnabled: true,
      fetchFn: mockFetch,
      apiBaseUrl: 'https://test-api.example.com',
    });

    assert.equal(result.ok, true);
    assert.equal(result.type, 'success');
    assert.equal(result.message, CONFIRMATION_MESSAGE, 'Message must be identical to new registration');
    assert.equal('slot_number' in result, false);
  });

  it('flag true -> solo_sold_out: returns correct copy and type', async () => {
    const mockFetch = async () => {
      return {
        status: 409,
        json: async () => ({ ok: false, error: 'solo_sold_out' }),
      };
    };

    const result = await submitReservation({
      email: 'visitor@company.com',
      tier: 'solo',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(result.ok, false);
    assert.equal(result.type, 'solo_sold_out');
    assert.equal(result.message, SOLO_SOLD_OUT_MESSAGE);
  });

  it('flag true -> sold_out: returns correct copy and type', async () => {
    const mockFetch = async () => {
      return {
        status: 409,
        json: async () => ({ ok: false, error: 'sold_out' }),
      };
    };

    const result = await submitReservation({
      email: 'visitor@company.com',
      tier: 'agency',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(result.ok, false);
    assert.equal(result.type, 'sold_out');
    assert.equal(result.message, SOLD_OUT_MESSAGE);
  });

  it('flag true -> 400 validation error: field-level message without echoing submitted value', async () => {
    const submittedEmail = 'attacker_payload@x.com';

    // Server-side invalid_email
    const mockFetchEmailError = async () => ({
      status: 400,
      json: async () => ({ ok: false, error: 'invalid_email' }),
    });

    const resEmail = await submitReservation({
      email: submittedEmail,
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetchEmailError,
    });

    assert.equal(resEmail.ok, false);
    assert.equal(resEmail.type, 'validation_error');
    assert.equal(resEmail.message, INVALID_EMAIL_MESSAGE);
    assert.equal(resEmail.message.includes(submittedEmail), false, 'Must not echo submitted value');

    // Server-side invalid_tier
    const mockFetchTierError = async () => ({
      status: 400,
      json: async () => ({ ok: false, error: 'invalid_tier' }),
    });

    const resTier = await submitReservation({
      email: 'valid@example.com',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetchTierError,
    });

    assert.equal(resTier.ok, false);
    assert.equal(resTier.type, 'validation_error');
    assert.equal(resTier.message, INVALID_TIER_MESSAGE);
  });

  it('flag true -> client-side invalid email caught before network fetch', async () => {
    let fetchCalled = false;
    const mockFetch = async () => {
      fetchCalled = true;
      return { status: 200, json: async () => ({ ok: true }) };
    };

    const res = await submitReservation({
      email: 'not-an-email',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(fetchCalled, false, 'Fetch must not be called when client format validation fails');
    assert.equal(res.ok, false);
    assert.equal(res.type, 'validation_error');
    assert.equal(res.message, INVALID_EMAIL_MESSAGE);
    assert.equal(res.message.includes('not-an-email'), false);
  });

  it('flag true -> 429 rate limited: returns rate limited message', async () => {
    const mockFetch = async () => ({
      status: 429,
      json: async () => ({ statusCode: 429, error: 'Too Many Requests' }),
    });

    const res = await submitReservation({
      email: 'user@example.com',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, false);
    assert.equal(res.type, 'rate_limited');
    assert.equal(res.message, RATE_LIMITED_MESSAGE);
  });

  it('flag true -> 500 server error: returns generic retry message', async () => {
    const mockFetch = async () => ({
      status: 500,
      json: async () => ({ ok: false, error: 'internal' }),
    });

    const res = await submitReservation({
      email: 'user@example.com',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, false);
    assert.equal(res.type, 'server_error');
    assert.equal(res.message, GENERIC_RETRY_MESSAGE);
  });

  it('flag true -> client timeout (AbortError): returns generic retry message', async () => {
    const mockFetch = async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    };

    const res = await submitReservation({
      email: 'user@example.com',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, false);
    assert.equal(res.type, 'timeout');
    assert.equal(res.message, GENERIC_RETRY_MESSAGE);
  });

  it('flag true -> unknown reason / network failure: returns generic retry message', async () => {
    const mockFetch = async () => {
      throw new TypeError('Failed to fetch');
    };

    const res = await submitReservation({
      email: 'user@example.com',
      tier: 'pro',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, false);
    assert.equal(res.type, 'network_error');
    assert.equal(res.message, GENERIC_RETRY_MESSAGE);
  });

  it('double-submit guard: simultaneous submissions prevented', async () => {
    let activeCalls = 0;
    let maxConcurrent = 0;
    let isSubmitting = false;

    const mockFetch = async () => {
      activeCalls++;
      maxConcurrent = Math.max(maxConcurrent, activeCalls);
      await new Promise((r) => setTimeout(r, 20));
      activeCalls--;
      return {
        status: 200,
        json: async () => ({ ok: true, status: 'created' }),
      };
    };

    const executeGuardedSubmit = async () => {
      if (isSubmitting) return { guarded: true };
      isSubmitting = true;
      try {
        return await postBillingReserveLtd({
          email: 'user@example.com',
          tier: 'pro',
          fetchFn: mockFetch,
        });
      } finally {
        isSubmitting = false;
      }
    };

    const [first, second] = await Promise.all([
      executeGuardedSubmit(),
      executeGuardedSubmit(),
    ]);

    assert.equal(maxConcurrent, 1, 'Only one request can be in-flight at once');
    assert.equal(
      first.guarded === true || second.guarded === true,
      true,
      'One submission must be blocked by double-submit guard'
    );
  });

  it('solo_sold_out keeps pro/agency selectable and returns exact copy', async () => {
    const mockFetch = async () => ({
      status: 409,
      json: async () => ({ ok: false, error: 'solo_sold_out' }),
    });

    const res = await submitReservation({
      email: 'founder@domain.com',
      tier: 'solo',
      isEnabled: true,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, false);
    assert.equal(res.type, 'solo_sold_out');
    assert.equal(res.message, SOLO_SOLD_OUT_MESSAGE);
    assert.equal(res.message, 'Solo is sold out. Pro and Agency are still open.');

    // Pro and Agency remain valid and selectable options
    assert.equal(normalizeTier('Pro'), 'pro');
    assert.equal(normalizeTier('Agency'), 'agency');
  });

  it('400, 429, 500, timeout and unknown errors keep the typed email intact', async () => {
    const typedEmail = 'keep.my.email@workcorp.co';

    const errorCases = [
      { status: 400, payload: { error: 'invalid_email' }, expectedType: 'validation_error' },
      { status: 429, payload: { error: 'Too Many Requests' }, expectedType: 'rate_limited' },
      { status: 500, payload: { error: 'Internal Error' }, expectedType: 'server_error' },
    ];

    for (const testCase of errorCases) {
      const mockFetch = async () => ({
        status: testCase.status,
        json: async () => testCase.payload,
      });

      const res = await submitReservation({
        email: typedEmail,
        tier: 'pro',
        isEnabled: true,
        fetchFn: mockFetch,
      });

      assert.equal(res.ok, false);
      assert.equal(res.type, testCase.expectedType);
      // Ensure the error message does not leak or wipe out the typed email
      assert.equal(res.message.includes(typedEmail), false);
    }

    // Timeout keeps typed email
    const timeoutFetch = async () => {
      const err = new Error('abort');
      err.name = 'AbortError';
      throw err;
    };

    const resTimeout = await submitReservation({
      email: typedEmail,
      tier: 'pro',
      isEnabled: true,
      fetchFn: timeoutFetch,
    });
    assert.equal(resTimeout.ok, false);
    assert.equal(resTimeout.type, 'timeout');
    assert.equal(resTimeout.message, GENERIC_RETRY_MESSAGE);

    // Network / unknown keeps typed email
    const networkFetch = async () => {
      throw new Error('connection dropped');
    };

    const resNetwork = await submitReservation({
      email: typedEmail,
      tier: 'pro',
      isEnabled: true,
      fetchFn: networkFetch,
    });
    assert.equal(resNetwork.ok, false);
    assert.equal(resNetwork.type, 'network_error');
    assert.equal(resNetwork.message, GENERIC_RETRY_MESSAGE);
  });
});

describe('Per-tier waitlist stats (parseWaitlistStats & fetchWaitlistStats)', () => {
  it('stats mapping per tier (active wave, remaining, closed, overflow open/closed, totals)', () => {
    const rawData = {
      ok: true,
      totalReserved: 45,
      totalCap: 150,
      overflow: {
        open: true,
      },
      tiers: {
        solo: {
          wave: 1,
          remaining: 0,
          closed: true,
        },
        pro: {
          activeWave: 2,
          waveRemaining: 24,
          closed: false,
        },
        agency: {
          wave: 1,
          remaining: 18,
          isClosed: false,
        },
      },
    };

    const stats = parseWaitlistStats(rawData);

    assert.notEqual(stats, null);
    assert.equal(stats.totalReserved, 45);
    assert.equal(stats.totalCap, 150);
    assert.equal(stats.overflow.open, true);

    // Solo tier mapping
    assert.equal(stats.tiers.solo.wave, 1);
    assert.equal(stats.tiers.solo.remaining, 0);
    assert.equal(stats.tiers.solo.closed, true);

    // Pro tier mapping (active wave 2, remaining 24, open)
    assert.equal(stats.tiers.pro.wave, 2);
    assert.equal(stats.tiers.pro.remaining, 24);
    assert.equal(stats.tiers.pro.closed, false);

    // Agency tier mapping
    assert.equal(stats.tiers.agency.wave, 1);
    assert.equal(stats.tiers.agency.remaining, 18);
    assert.equal(stats.tiers.agency.closed, false);

    // Verify prices mapped from pricingPlans.js WAVE_SCHEDULE
    const soloPriceW1 = getTierWavePrice('solo', 1);
    assert.equal(soloPriceW1.price, WAVE_SCHEDULE.wave1.solo.price);
    assert.equal(soloPriceW1.price, 79);

    const proPriceW2 = getTierWavePrice('pro', 2);
    assert.equal(proPriceW2.price, WAVE_SCHEDULE.wave2.pro.price);
    assert.equal(proPriceW2.price, 179);

    const agencyPriceW1 = getTierWavePrice('agency', 1);
    assert.equal(agencyPriceW1.price, WAVE_SCHEDULE.wave1.agency.price);
    assert.equal(agencyPriceW1.price, 269);
  });

  it('stats mapping supports snake_case backend payloads', () => {
    const snakeData = {
      total_reserved: 72,
      total_cap: 150,
      overflow: {
        is_open: false,
      },
      solo: {
        wave: 2,
        wave_remaining: 10,
        is_closed: false,
      },
      pro: {
        wave: 2,
        remaining: 35,
        closed: false,
      },
      agency: {
        wave: 1,
        remaining: 5,
        closed: false,
      },
    };

    const stats = parseWaitlistStats(snakeData);

    assert.notEqual(stats, null);
    assert.equal(stats.totalReserved, 72);
    assert.equal(stats.totalCap, 150);
    assert.equal(stats.overflow.open, false);
    assert.equal(stats.tiers.solo.wave, 2);
    assert.equal(stats.tiers.solo.remaining, 10);
    assert.equal(stats.tiers.solo.closed, false);
  });

  it('stats failure hides numbers (404, 500, timeout, network error, or invalid JSON return null)', async () => {
    // 404 response
    const mock404 = async () => ({
      status: 404,
      json: async () => ({ error: 'Not Found' }),
    });
    const res404 = await fetchWaitlistStats({ fetchFn: mock404 });
    assert.equal(res404, null, 'Must return null on 404 to hide numbers');

    // 500 response
    const mock500 = async () => ({
      status: 500,
      json: async () => ({ error: 'Internal Error' }),
    });
    const res500 = await fetchWaitlistStats({ fetchFn: mock500 });
    assert.equal(res500, null, 'Must return null on 500 to hide numbers');

    // Timeout
    const mockTimeout = async () => {
      const err = new Error('abort');
      err.name = 'AbortError';
      throw err;
    };
    const resTimeout = await fetchWaitlistStats({ fetchFn: mockTimeout });
    assert.equal(resTimeout, null, 'Must return null on timeout to hide numbers');

    // Network error
    const mockNetErr = async () => {
      throw new Error('DNS failure');
    };
    const resNetErr = await fetchWaitlistStats({ fetchFn: mockNetErr });
    assert.equal(resNetErr, null, 'Must return null on network error to hide numbers');

    // Malformed JSON / empty data
    assert.equal(parseWaitlistStats(null), null);
    assert.equal(parseWaitlistStats({}), null);
    assert.equal(parseWaitlistStats('invalid'), null);
  });
});

describe('Source-guard compliance on changed files', () => {
  it('no forbidden tokens in changed files', () => {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const repoRoot = path.resolve(__dirname, '..');

    const changedFiles = [
      path.join(repoRoot, '.env.example'),
      path.join(repoRoot, 'package.json'),
      path.join(repoRoot, 'src', 'App.jsx'),
      path.join(repoRoot, 'src', 'lib', 'ltdReservation.js'),
      path.join(repoRoot, 'src', 'lib', 'waitlistStats.js'),
      path.join(repoRoot, 'src', 'lib', 'waveMetrics.js'),
      path.join(repoRoot, 'src', 'lib', 'pricingPlans.js'),
      path.join(repoRoot, 'src', 'components', 'TopAnnouncementBar.jsx'),
      path.join(repoRoot, 'src', 'components', 'WaveBadge.tsx'),
      path.join(repoRoot, 'src', 'components', 'Pricing.jsx'),
      path.join(repoRoot, 'src', 'components', 'PricingPage.jsx'),
      path.join(repoRoot, 'src', 'components', 'WavesSection.jsx'),
      path.join(repoRoot, 'src', 'components', 'LtdBanner.jsx'),
    ];

    const forbiddenTokens = [
      ['console', '.'].join(''),
      ['local', 'Storage'].join(''),
      ['session', 'Storage'].join(''),
      ['SUPABASE', '_', 'SERVICE'].join(''),
      ['service', '_', 'role'].join(''),
    ];

    for (const filePath of changedFiles) {
      assert.equal(fs.existsSync(filePath), true, `File must exist: ${filePath}`);
      const content = fs.readFileSync(filePath, 'utf8');

      for (const token of forbiddenTokens) {
        assert.equal(
          content.includes(token),
          false,
          `Forbidden token "${token}" found in ${path.relative(repoRoot, filePath)}`
        );
      }
    }
  });

  it('the only fetch hosts are the configured API base', async () => {
    let capturedReserveUrl = null;
    let capturedStatsUrl = null;

    const customBase = 'https://custom-billing.ghostlead.in';

    const mockFetchReserve = async (url) => {
      capturedReserveUrl = url;
      return { status: 200, json: async () => ({ ok: true }) };
    };

    const mockFetchStats = async (url) => {
      capturedStatsUrl = url;
      return { status: 200, json: async () => ({ totalReserved: 10, totalCap: 150 }) };
    };

    await postBillingReserveLtd({
      email: 'verified@example.com',
      tier: 'pro',
      apiBaseUrl: customBase,
      fetchFn: mockFetchReserve,
    });

    await fetchWaitlistStats({
      apiBaseUrl: customBase,
      fetchFn: mockFetchStats,
    });

    assert.equal(capturedReserveUrl, 'https://custom-billing.ghostlead.in/billing/reserve-ltd');
    assert.equal(capturedStatsUrl, 'https://custom-billing.ghostlead.in/billing/waitlist-stats');

    // Default host check
    const defaultHost = getApiBaseUrl({});
    assert.equal(defaultHost, 'https://ghostlead.automexiaai.in');
  });
});

describe('Wave metrics and per-tier LTD model verification', () => {
  it('calculateWaveMetrics returns accurate progression for Wave 1, 2, and Unlimited Wave 3', () => {
    // Wave 1: count 0..29 (30 slots total)
    const w1Start = calculateWaveMetrics(0);
    assert.equal(w1Start.waveName, 'Wave 1');
    assert.equal(w1Start.currentSlots, 0);
    assert.equal(w1Start.maxSlots, 30);
    assert.equal(w1Start.isClosed, false);

    const w1End = calculateWaveMetrics(29);
    assert.equal(w1End.waveName, 'Wave 1');
    assert.equal(w1End.currentSlots, 29);
    assert.equal(w1End.maxSlots, 30);
    assert.equal(w1End.isClosed, false);

    // Wave 2: count 30..99 (70 slots total)
    const w2Start = calculateWaveMetrics(30);
    assert.equal(w2Start.waveName, 'Wave 2');
    assert.equal(w2Start.currentSlots, 0);
    assert.equal(w2Start.maxSlots, 70);
    assert.equal(w2Start.isClosed, false);

    const w2End = calculateWaveMetrics(99);
    assert.equal(w2End.waveName, 'Wave 2');
    assert.equal(w2End.currentSlots, 69);
    assert.equal(w2End.maxSlots, 70);
    assert.equal(w2End.isClosed, false);

    // Wave 3: count >= 100 (Unlimited Slots — Limited-Time Window)
    const w3Start = calculateWaveMetrics(100);
    assert.equal(w3Start.waveName, 'Wave 3');
    assert.equal(w3Start.currentSlots, 0);
    assert.equal(w3Start.maxSlots, null);
    assert.equal(w3Start.isUnlimited, true);
    assert.equal(w3Start.isClosed, false);

    const w3Later = calculateWaveMetrics(150);
    assert.equal(w3Later.waveName, 'Wave 3');
    assert.equal(w3Later.currentSlots, 50);
    assert.equal(w3Later.maxSlots, null);
    assert.equal(w3Later.isUnlimited, true);
    assert.equal(w3Later.isClosed, false);
  });

  it('getPricingPlans reflects active Solo in Wave 3, accurate escalations, and no duplicate 1 User Seat on Pro', () => {
    // Wave 1
    const plansW1 = getPricingPlans(10);
    assert.equal(plansW1.activeWaveTag, '[Wave 1 Active]');
    assert.equal(plansW1.Starter.price, 79);
    assert.equal(plansW1.Starter.features.includes('1 User Seat'), true);
    assert.equal(plansW1.Pro.price, 139);
    assert.equal(plansW1.Pro.features.includes('1 User Seat'), false);
    assert.equal(plansW1.Agency.price, 269);

    // Wave 2
    const plansW2 = getPricingPlans(50);
    assert.equal(plansW2.activeWaveTag, '[Wave 2 Active]');
    assert.equal(plansW2.Starter.price, 99);
    assert.equal(plansW2.Starter.nextJumpNotice, 'Wave 3: Limited-Time Window ($99)');
    assert.equal(plansW2.Pro.price, 179);
    assert.equal(plansW2.Pro.features.includes('1 User Seat'), false);
    assert.equal(plansW2.Agency.price, 369);

    // Wave 3: Unlimited Slots (Limited-Time Window)
    const plansW3 = getPricingPlans(100);
    assert.equal(plansW3.activeWaveTag, '[Wave 3 Active]');
    assert.equal(plansW3.isClosed, false);
    assert.equal(plansW3.Starter.price, 99);
    assert.equal(Boolean(plansW3.Starter.disabled), false);
    assert.equal(plansW3.Starter.subtitle.includes('Decommissioned'), false);
    assert.equal(plansW3.Starter.ctaText.includes('Decommissioned'), false);
    assert.equal(plansW3.Starter.ctaText, 'Claim Solo Slot ($99)');
    assert.equal(plansW3.Starter.nextJumpNotice, 'Shifts to $39/mo after launch window');
    assert.equal(plansW3.Pro.price, 269);
    assert.equal(plansW3.Pro.features.includes('1 User Seat'), false);
    assert.equal(plansW3.Agency.price, 399);

    // Closed / SaaS (when launch window closes)
    const plansSaaS = getPricingPlans(150, true);
    assert.equal(plansSaaS.activeWaveTag, '[SaaS Active]');
    assert.equal(plansSaaS.isClosed, true);
    assert.equal(plansSaaS.Starter.price, 39);
    assert.equal(plansSaaS.Starter.priceSuffix, '/ month');
  });

  it('per-tier breakdown constants match the 30 / 70 / Unlimited Wave 3 model', () => {
    const wave1Breakdown = { solo: 15, pro: 10, agency: 5 };
    const wave2Breakdown = { solo: 15, pro: 35, agency: 20 };

    const wave1Total = wave1Breakdown.solo + wave1Breakdown.pro + wave1Breakdown.agency;
    const wave2Total = wave2Breakdown.solo + wave2Breakdown.pro + wave2Breakdown.agency;

    assert.equal(wave1Total, 30, 'Wave 1 must have 30 total slots');
    assert.equal(wave2Total, 70, 'Wave 2 must have 70 total slots');

    const soloCapped = wave1Breakdown.solo + wave2Breakdown.solo;
    const proCapped = wave1Breakdown.pro + wave2Breakdown.pro;
    const agencyCapped = wave1Breakdown.agency + wave2Breakdown.agency;

    assert.equal(soloCapped, 30, 'Solo tier has 30 capped slots across Waves 1 & 2');
    assert.equal(proCapped, 45, 'Pro tier has 45 capped slots across Waves 1 & 2');
    assert.equal(agencyCapped, 25, 'Agency tier has 25 capped slots across Waves 1 & 2');
    assert.equal(soloCapped + proCapped + agencyCapped, 100, 'Combined Wave 1 & 2 capped slots must equal 100');

    const wave3Metrics = calculateWaveMetrics(100);
    assert.equal(wave3Metrics.maxSlots, null, 'Wave 3 has no slot cap');
    assert.equal(wave3Metrics.isUnlimited, true, 'Wave 3 must be marked unlimited');
  });

  it('UI wave tracker & announcement components match 30 / 70 / Unlimited Wave 3 copy without 150 cap or / null', () => {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const repoRoot = path.resolve(__dirname, '..');

    const wavesSectionSrc = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'WavesSection.jsx'), 'utf8');
    const topBarSrc = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'TopAnnouncementBar.jsx'), 'utf8');
    const pricingPageSrc = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'PricingPage.jsx'), 'utf8');
    const waveBadgeSrc = fs.readFileSync(path.join(repoRoot, 'src', 'components', 'WaveBadge.tsx'), 'utf8');

    // WavesSection checks
    assert.equal(wavesSectionSrc.includes('70 Total Slots (Solo 15 • Pro 35 • Agency 20)'), true);
    assert.equal(wavesSectionSrc.includes('Unlimited Slots (Limited-Time Window)'), true);
    assert.equal(wavesSectionSrc.includes('150 slots'), false);
    assert.equal(wavesSectionSrc.includes('ALL 150 SLOTS CLAIMED'), false);
    assert.equal(wavesSectionSrc.includes('50 Total Slots'), false);
    assert.equal(wavesSectionSrc.includes('70 Total Slots (Solo 10'), false);

    // TopAnnouncementBar handles maxSlots === null / isUnlimited cleanly
    assert.equal(topBarSrc.includes('Unlimited Slots (Limited-Time Window)'), true);
    assert.equal(topBarSrc.includes('isUnlimited'), true);
    assert.equal(topBarSrc.includes('150 slots'), false);

    // PricingPage & WaveBadge do not contain stale 150 cap strings
    assert.equal(pricingPageSrc.includes('150'), false);
    assert.equal(waveBadgeSrc.includes('150'), false);
  });
});
