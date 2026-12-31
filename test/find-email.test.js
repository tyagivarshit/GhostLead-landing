import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PATTERN_ONLY_LABEL,
  PATTERN_ONLY_NOTE,
  SANDBOX_MESSAGES,
  TURNSTILE_SCRIPT_URL,
  classifyEmailDeliverability,
  computeSandboxChecksCount,
  createTurnstileController,
  extractSingleTopCandidate,
  getFindEmailPresentation,
  normalizeFindEmailResult,
} from '../src/lib/findEmailResult.js';
import { isWaitlistStatsEnabled } from '../src/lib/waitlistStats.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const appJsxPath = path.join(repoRoot, 'src', 'App.jsx');

describe('Find Email Sandbox - Requirements Verification', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');

  it('Requirement 1: Input Support allows single names and full names, sending { fullName: trimmedName, domain: cleanDomain, turnstileToken }', () => {
    // Verifies trimmedName, cleanDomain, and turnstileToken are created and sent
    assert.equal(
      appJsxContent.includes('fullName: trimmedName'),
      true,
      'Must send { fullName: trimmedName, domain: cleanDomain, turnstileToken }'
    );
    assert.equal(
      appJsxContent.includes('domain: cleanDomain'),
      true,
      'Must send domain: cleanDomain'
    );
    assert.equal(
      appJsxContent.includes('turnstileToken'),
      true,
      'Must include turnstileToken in sandbox request bodies'
    );
    // Verifies single-name or full-name inputs are permitted without multi-word restriction
    assert.equal(
      appJsxContent.includes('const trimmedName = nameInput.trim();'),
      true,
      'Must trim input without splitting or rejecting single words'
    );
    // Verifies UI placeholder mentions single and full names
    assert.equal(
      appJsxContent.includes('Varshit or Patrick Collison'),
      true,
      'UI placeholder must showcase single and full names'
    );
  });

  it('Requirement 2: Result Card State - Pattern Match / Honest Copy (found: true & email present)', () => {
    assert.equal(
      appJsxContent.includes('isDeliverable'),
      true,
      'Must determine deliverable state'
    );
    // Email displayed
    assert.equal(
      appJsxContent.includes('{emailResult.email}'),
      true,
      'Must display emailResult.email'
    );
    // Matched pattern badge
    assert.equal(
      appJsxContent.includes('{emailResult.pattern}'),
      true,
      'Must display pattern badge'
    );
    // Honest presentation labels & removal of old SMTP-verified claims
    assert.equal(
      appJsxContent.includes('getFindEmailPresentation(emailResult)'),
      true,
      'Must compute honest presentation labels from findEmailResult'
    );
    assert.equal(
      appJsxContent.includes('{presentation.badgeLabel}'),
      true,
      'Must render presentation badgeLabel'
    );
    assert.equal(
      appJsxContent.includes('{presentation.sectionLabel}'),
      true,
      'Must render presentation sectionLabel'
    );
    assert.equal(
      appJsxContent.includes('{presentation.note}'),
      true,
      'Must render presentation note'
    );
    assert.equal(
      appJsxContent.includes('SMTP Verified'),
      false,
      'Must not claim SMTP Verified in sandbox result'
    );
    assert.equal(
      appJsxContent.includes('100% SMTP Handshake Verified'),
      false,
      'Must not claim 100% SMTP Handshake Verified in sandbox result'
    );
    assert.equal(
      appJsxContent.includes('Verified Email Address'),
      false,
      'Must not claim Verified Email Address in sandbox result'
    );
    // Copy email button
    assert.equal(
      appJsxContent.includes('handleCopyEmail(emailResult.email)'),
      true,
      'Must have one-click copy button for candidate email'
    );
  });

  it('Requirement 2: Response with verification "pattern_only" renders "Likely patterns (not verified)" label and does not render "Verified"', () => {
    const patternOnlyResponse = normalizeFindEmailResult(
      {
        ok: true,
        found: true,
        email: 'patrick@stripe.com',
        pattern: 'first',
        verification: 'pattern_only',
        fullName: 'Patrick Collison',
        domain: 'stripe.com',
      },
      'Patrick Collison',
      'stripe.com'
    );

    const presentation = getFindEmailPresentation(patternOnlyResponse);
    assert.equal(presentation.isPatternOnly, true);
    assert.equal(presentation.badgeLabel, PATTERN_ONLY_LABEL);
    assert.equal(presentation.sectionLabel, PATTERN_ONLY_LABEL);
    assert.equal(presentation.note, PATTERN_ONLY_NOTE);
    assert.equal(presentation.footerHeadline, 'Pattern suggestion only.');
    assert.equal(
      presentation.footerBody,
      'These are common email formats for this company. Use the Chrome extension or dashboard to verify contacts before you send.'
    );

    const footerText = `${presentation.footerHeadline} ${presentation.footerBody}`;
    for (const forbidden of [
      'deliverable',
      'undeliverable',
      'bounce',
      'mailbox',
      'verified',
      'Verified',
    ]) {
      assert.equal(
        footerText.includes(forbidden),
        false,
        `Pattern-only footer must not contain "${forbidden}"`
      );
    }

    const renderedText = [
      presentation.badgeLabel,
      presentation.sectionLabel,
      presentation.note,
      presentation.footerHeadline,
      presentation.footerBody,
    ].join(' ');
    assert.equal(renderedText.includes('Likely patterns (not verified)'), true);
    assert.equal(renderedText.includes('Verified'), false);

    // Pattern-only precedence: even with catch_all or found: false, pattern_only wins
    for (const variant of [
      { ok: true, found: false, verification: 'pattern_only', deliverability: 'undeliverable' },
      { ok: true, found: false, verification: 'pattern_only', deliverability: 'catch_all' },
    ]) {
      const variantPresentation = getFindEmailPresentation(variant);
      assert.equal(variantPresentation.isPatternOnly, true);
      assert.equal(variantPresentation.badgeLabel, PATTERN_ONLY_LABEL);
      assert.equal(variantPresentation.sectionLabel, PATTERN_ONLY_LABEL);
      assert.equal(variantPresentation.footerHeadline, 'Pattern suggestion only.');
      const variantFooter = `${variantPresentation.footerHeadline} ${variantPresentation.footerBody}`;
      for (const forbidden of [
        'deliverable',
        'undeliverable',
        'bounce',
        'mailbox',
        'verified',
        'Verified',
      ]) {
        assert.equal(variantFooter.includes(forbidden), false);
      }
    }

    // App.jsx delegates footer copy to presentation for all branches
    assert.equal(appJsxContent.includes('{presentation.footerHeadline}'), true);
    assert.equal(appJsxContent.includes('{presentation.footerBody}'), true);
    assert.equal(appJsxContent.includes('Dead and undeliverable mailboxes'), false);
  });

  it('Requirement 2: Result Card State - Catch-All Domain Notice (deliverability: catch_all)', () => {
    assert.equal(
      appJsxContent.includes("emailResult.deliverability === 'catch_all'"),
      true,
      'Must detect catch-all deliverability'
    );
    // Exact catch-all notice wording
    assert.equal(
      appJsxContent.includes('is a catch-all domain, so single-mailbox deliverability cannot be guaranteed'),
      true,
      'Must show exact catch-all notice text'
    );
    // Catch-All / Risky badge and candidate display
    assert.equal(
      appJsxContent.includes('Catch-All / Risky'),
      true,
      'Must display Catch-All / Risky badge'
    );
    assert.equal(
      appJsxContent.includes('{candidateEmail}'),
      true,
      'Must display candidateEmail on catch-all/risky domains'
    );
    assert.equal(
      appJsxContent.includes('handleCopyEmail(candidateEmail)'),
      true,
      'Must have copy button for candidateEmail on catch-all/risky domains'
    );
    // CTA to verify/export in GhostLead
    assert.equal(
      appJsxContent.includes('Verify / Export in GhostLead'),
      true,
      'Must include CTA to verify/export in GhostLead'
    );
  });

  it('Requirement 2 & 3: Catch-all and risky domains surface single top candidate without enumerating multiple patterns', () => {
    // 1. Catch-all with null email falls back to single top candidate (patrick@stripe.com)
    const catchAllNoEmail = normalizeFindEmailResult(
      {
        ok: true,
        found: false,
        email: null,
        pattern: null,
        deliverability: 'catch_all',
        fullName: 'Patrick Collison',
        domain: 'stripe.com',
      },
      'Patrick Collison',
      'stripe.com'
    );
    assert.equal(catchAllNoEmail.email, 'patrick@stripe.com');
    assert.equal(catchAllNoEmail.pattern, 'first');
    assert.equal(catchAllNoEmail.deliverability, 'catch_all');
    assert.equal(classifyEmailDeliverability(catchAllNoEmail).isCatchAllOrRisky, true);

    // 2. Risky domain is classified as catch-all/risky (not deliverable or undeliverable)
    const riskyResult = normalizeFindEmailResult(
      {
        ok: true,
        found: false,
        email: 'patrick@stripe.com',
        pattern: 'first',
        deliverability: 'risky',
        fullName: 'Patrick Collison',
        domain: 'stripe.com',
      },
      'Patrick Collison',
      'stripe.com'
    );
    const riskyState = classifyEmailDeliverability(riskyResult);
    assert.equal(riskyState.isRisky, true);
    assert.equal(riskyState.isCatchAllOrRisky, true);
    assert.equal(riskyState.isDeliverable, false);
    assert.equal(riskyState.isUndeliverable, false);
    assert.equal(riskyResult.email, 'patrick@stripe.com');

    // 3. Multiple candidates on catch-all/risky are capped to at most one top candidate
    const multiCandidateCatchAll = normalizeFindEmailResult(
      {
        ok: true,
        found: false,
        deliverability: 'catch-all',
        fullName: 'Patrick Collison',
        domain: 'stripe.com',
        candidates: [
          { email: 'patrick@stripe.com', pattern: 'first' },
          { email: 'patrick.collison@stripe.com', pattern: 'first.last' },
          { email: 'pcollison@stripe.com', pattern: 'flast' },
        ],
      },
      'Patrick Collison',
      'stripe.com'
    );
    assert.equal(multiCandidateCatchAll.email, 'patrick@stripe.com');
    assert.equal(multiCandidateCatchAll.pattern, 'first');
    assert.equal(multiCandidateCatchAll.candidates.length, 1);

    // 4. Single-word name fallback works cleanly on catch-all
    const singleNameTop = extractSingleTopCandidate(
      { ok: true, deliverability: 'catch_all', fullName: 'Varshit', domain: 'automexiaai.in' },
      'Varshit',
      'automexiaai.in'
    );
    assert.equal(singleNameTop.email, 'varshit@automexiaai.in');
    assert.equal(singleNameTop.pattern, 'first');

    // 5. Undeliverable domains do not get classified as catch-all/risky
    const undeliverableState = classifyEmailDeliverability({
      ok: true,
      found: false,
      email: null,
      deliverability: 'undeliverable',
    });
    assert.equal(undeliverableState.isUndeliverable, true);
    assert.equal(undeliverableState.isCatchAllOrRisky, false);
  });

  it('Requirement 2: Result Card State - Undeliverable / Not Found (found: false & deliverability: undeliverable)', () => {
    assert.equal(
      appJsxContent.includes('isUndeliverable'),
      true,
      'Must handle undeliverable state'
    );
    assert.equal(
      appJsxContent.includes('Not found / Undeliverable'),
      true,
      'Must display clean Not found / Undeliverable state'
    );
    // Bogus candidate list must NOT be rendered
    assert.equal(
      appJsxContent.includes('Alternative Candidate Patterns'),
      false,
      'Bogus candidate pattern list must be removed'
    );
  });

  it('Requirement 3: Error & Quota States show rose Inspection Notice alert banner', () => {
    assert.equal(
      appJsxContent.includes('Inspection Notice'),
      true,
      'Must display Inspection Notice'
    );
    assert.equal(
      appJsxContent.includes('bg-rose-50'),
      true,
      'Must use rose alert banner styling'
    );
    // 400 and 429 error handling
    assert.equal(
      appJsxContent.includes('res?.status === 429'),
      true,
      'Must handle 429 rate limit / quota cap'
    );
    assert.equal(
      appJsxContent.includes('res?.status === 400'),
      true,
      'Must handle 400 bad request'
    );
    assert.equal(
      appJsxContent.includes('serverMessage'),
      true,
      'Must display server message from data?.message'
    );
  });

  it('Requirement 3: Domain Lookup tab and 5-check UI counter flow remain intact', () => {
    assert.equal(
      appJsxContent.includes("sandboxTab === 'domain-lookup'"),
      true,
      'Domain Lookup tab switcher must remain intact'
    );
    assert.equal(
      appJsxContent.includes('handleDemoVerify'),
      true,
      'Domain verification handler must remain intact'
    );
    assert.equal(
      appJsxContent.includes('isLimitReached ? \'5 / 5 (Limit Reached)\' : `${checksCount} / 5`'),
      true,
      '5-check counter flow must remain intact'
    );
  });

  it('Source-guard compliance: no forbidden tokens in App.jsx', () => {
    const forbiddenTokens = [
      ['console', '.'].join(''),
      ['local', 'Storage'].join(''),
      ['session', 'Storage'].join(''),
      ['SUPABASE', '_', 'SERVICE'].join(''),
      ['service', '_', 'role'].join(''),
    ];

    for (const token of forbiddenTokens) {
      assert.equal(
        appJsxContent.includes(token),
        false,
        `Forbidden token "${token}" found in App.jsx`
      );
    }
  });
});

describe('Sandbox Turnstile & Quota Integration', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');
  const findEmailResultPath = path.join(repoRoot, 'src', 'lib', 'findEmailResult.js');
  const findEmailResultContent = fs.readFileSync(findEmailResultPath, 'utf8');

  it('includes turnstileToken in both check-domain and find-email POST bodies and sets credentials: include', () => {
    const checkDomainBlockMatch = appJsxContent.match(
      /\/api\/public\/check-domain[\s\S]{0,400}?body:\s*JSON\.stringify\(\{[\s\S]*?\}\)/
    );
    assert.ok(checkDomainBlockMatch, 'check-domain fetch call must be present');
    assert.equal(
      checkDomainBlockMatch[0].includes("credentials: 'include'"),
      true,
      'check-domain fetch must set credentials: include'
    );
    assert.equal(
      checkDomainBlockMatch[0].includes('domain: cleanDomain'),
      true,
      'check-domain body must keep domain: cleanDomain'
    );
    assert.equal(
      checkDomainBlockMatch[0].includes('turnstileToken'),
      true,
      'check-domain body must include turnstileToken'
    );

    const findEmailBlockMatch = appJsxContent.match(
      /\/api\/public\/find-email[\s\S]{0,400}?body:\s*JSON\.stringify\(\{[\s\S]*?\}\)/
    );
    assert.ok(findEmailBlockMatch, 'find-email fetch call must be present');
    assert.equal(
      findEmailBlockMatch[0].includes("credentials: 'include'"),
      true,
      'find-email fetch must set credentials: include'
    );
    assert.equal(
      findEmailBlockMatch[0].includes('fullName: trimmedName'),
      true,
      'find-email body must keep fullName: trimmedName'
    );
    assert.equal(
      findEmailBlockMatch[0].includes('domain: cleanDomain'),
      true,
      'find-email body must keep domain: cleanDomain'
    );
    assert.equal(
      findEmailBlockMatch[0].includes('turnstileToken'),
      true,
      'find-email body must include turnstileToken'
    );
  });

  it('loads Turnstile script once and reads site key from import.meta.env.VITE_TURNSTILE_SITE_KEY', () => {
    assert.equal(
      TURNSTILE_SCRIPT_URL.startsWith('https://challenges.cloudflare.com/turnstile/v0/api.js'),
      true
    );
    assert.equal(
      appJsxContent.includes('import.meta.env.VITE_TURNSTILE_SITE_KEY'),
      true,
      'App.jsx must read site key from import.meta.env.VITE_TURNSTILE_SITE_KEY'
    );
    assert.equal(
      appJsxContent.includes('https://challenges.cloudflare.com/turnstile/v0/api.js'),
      true,
      'App.jsx must reference official Turnstile script URL'
    );
    assert.equal(
      appJsxContent.includes('turnstileScriptPromise'),
      true,
      'App.jsx loader must deduplicate script loading via cached promise'
    );
  });

  it('handles 403 challenge_failed, 503 sandbox_unavailable, and 429 quota_exceeded messages while preserving rate_limited', () => {
    assert.equal(
      SANDBOX_MESSAGES.CHALLENGE_FAILED,
      'Security check failed. Please try again.'
    );
    assert.equal(
      SANDBOX_MESSAGES.SANDBOX_UNAVAILABLE,
      'Sandbox is busy right now. Please try again in a few minutes.'
    );
    assert.equal(
      SANDBOX_MESSAGES.QUOTA_EXCEEDED,
      'You have used your 5 free checks in the last 24 hours. Come back later or sign up for full access.'
    );
    assert.equal(
      SANDBOX_MESSAGES.UNAVAILABLE,
      'Security check unavailable right now'
    );

    assert.equal(
      findEmailResultContent.includes('Security check failed. Please try again.'),
      true
    );
    assert.equal(
      findEmailResultContent.includes('Sandbox is busy right now. Please try again in a few minutes.'),
      true
    );
    assert.equal(
      findEmailResultContent.includes(
        'You have used your 5 free checks in the last 24 hours. Come back later or sign up for full access.'
      ),
      true
    );

    assert.equal(appJsxContent.includes("errorCode === 'challenge_failed'"), true);
    assert.equal(appJsxContent.includes('res?.status === 403'), true);
    assert.equal(appJsxContent.includes("errorCode === 'sandbox_unavailable'"), true);
    assert.equal(appJsxContent.includes('res?.status === 503'), true);
    assert.equal(appJsxContent.includes("errorCode === 'quota_exceeded'"), true);
    assert.equal(appJsxContent.includes("errorCode === 'rate_limited'"), true);
    assert.equal(appJsxContent.includes("errorCode === 'domain_rate_limited'"), true);
  });

  it('computes sandbox checks count from server remaining/used quota when available and falls back to in-memory increment', () => {
    assert.equal(computeSandboxChecksCount({ ok: true, remaining: 4 }, 0), 1);
    assert.equal(computeSandboxChecksCount({ ok: true, remaining: 0 }, 4), 5);
    assert.equal(computeSandboxChecksCount({ ok: true, quota: { remaining: 2 } }, 0), 3);
    assert.equal(computeSandboxChecksCount({ ok: true, used: 3 }, 0), 3);
    assert.equal(computeSandboxChecksCount({ ok: true, quota: { used: 5 } }, 2), 5);
    assert.equal(computeSandboxChecksCount({ ok: false, error: 'quota_exceeded' }, 1), 5);
    assert.equal(computeSandboxChecksCount({ ok: true }, 2), 3);
    assert.equal(computeSandboxChecksCount({ ok: true }, 5), 5);
  });

  it('missing site key shows unavailable message and makes no script load, widget render, or fetch', async () => {
    let scriptLoaded = false;
    let renderCalled = false;

    const controller = createTurnstileController({
      getSiteKey: () => '',
      loadScript: async () => {
        scriptLoaded = true;
        return {
          render: () => {
            renderCalled = true;
            return 'widget-1';
          },
          execute: () => {},
          reset: () => {},
        };
      },
      getContainer: () => ({ id: 'turnstile-box' }),
    });

    await assert.rejects(
      () => controller.execute(),
      (err) => {
        assert.equal(err.message, 'Security check unavailable right now');
        assert.equal(err.code, 'missing_site_key');
        return true;
      }
    );

    assert.equal(scriptLoaded, false);
    assert.equal(renderCalled, false);

    // App.jsx guards both handlers with !TURNSTILE_SITE_KEY before any fetch
    const demoVerifyMatch = appJsxContent.match(
      /const handleDemoVerify = async[\s\S]*?const endpoint = `\$\{API_BASE_URL\}\/api\/public\/check-domain`;/
    );
    assert.ok(demoVerifyMatch);
    assert.equal(
      demoVerifyMatch[0].includes('if (!TURNSTILE_SITE_KEY)'),
      true,
      'handleDemoVerify must abort before fetch when VITE_TURNSTILE_SITE_KEY is unset'
    );
    assert.equal(
      demoVerifyMatch[0].includes('SANDBOX_MESSAGES.UNAVAILABLE'),
      true,
      'handleDemoVerify must show unavailable message when site key is unset'
    );

    const findEmailMatch = appJsxContent.match(
      /const handleFindEmail = async[\s\S]*?const endpoint = `\$\{API_BASE_URL\}\/api\/public\/find-email`;/
    );
    assert.ok(findEmailMatch);
    assert.equal(
      findEmailMatch[0].includes('if (!TURNSTILE_SITE_KEY)'),
      true,
      'handleFindEmail must abort before fetch when VITE_TURNSTILE_SITE_KEY is unset'
    );
    assert.equal(
      findEmailMatch[0].includes('SANDBOX_MESSAGES.UNAVAILABLE'),
      true,
      'handleFindEmail must show unavailable message when site key is unset'
    );
  });

  it('Turnstile controller renders once in invisible/managed mode on submit, yields a fresh token per submit, and resets after request', async () => {
    const renderCalls = [];
    const executeCalls = [];
    const resetCalls = [];
    let tokenSeq = 0;
    let activeOptions = null;

    const mockTurnstile = {
      render(container, options) {
        renderCalls.push({ container, options });
        activeOptions = options;
        return 'widget-0';
      },
      execute(target) {
        executeCalls.push(target);
        tokenSeq += 1;
        activeOptions.callback(`token-${tokenSeq}`);
      },
      reset(id) {
        resetCalls.push(id);
      },
    };

    const controller = createTurnstileController({
      getSiteKey: () => 'test-site-key',
      loadScript: async () => mockTurnstile,
      getContainer: () => ({ id: 'sandbox-turnstile' }),
    });

    const token1 = await controller.execute();
    controller.reset(mockTurnstile);
    const token2 = await controller.execute();
    controller.reset(mockTurnstile);

    assert.equal(token1, 'token-1');
    assert.equal(token2, 'token-2');
    assert.equal(renderCalls.length, 1);
    assert.equal(renderCalls[0].options.execution, 'execute');
    assert.equal(renderCalls[0].options.appearance, 'interaction-only');
    assert.deepEqual(executeCalls, ['widget-0', 'widget-0']);
    assert.deepEqual(resetCalls, ['widget-0', 'widget-0']);

    // Error callback rejects with challenge failed message
    const failingTurnstile = {
      render(_container, options) {
        activeOptions = options;
        return 'widget-err';
      },
      execute() {
        activeOptions['error-callback']();
      },
      reset() {},
    };
    const failingController = createTurnstileController({
      getSiteKey: () => 'test-site-key',
      loadScript: async () => failingTurnstile,
      getContainer: () => ({ id: 'sandbox-turnstile' }),
    });
    await assert.rejects(
      () => failingController.execute(),
      (err) => err.message === 'Security check failed. Please try again.'
    );
  });
});

describe('Landing Page Feature Cards and Founder Scarcity Verification', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');
  const ltdBannerPath = path.join(repoRoot, 'src', 'components', 'LtdBanner.jsx');
  const ltdBannerContent = fs.readFileSync(ltdBannerPath, 'utf8');

  it('Feature Cards: Phone Number Enrichment and Built-in Email Sending with alternating layout', () => {
    // Card 1: Phone Number Enrichment
    assert.equal(
      appJsxContent.includes('Phone Number Enrichment • Pay on Match Only'),
      true
    );
    assert.equal(
      appJsxContent.includes('Find verified direct dials and mobile numbers alongside leads'),
      true
    );
    assert.equal(
      appJsxContent.includes('charges credits only when a valid number is matched'),
      true
    );

    // Card 2: Built-in Email Sending
    assert.equal(
      appJsxContent.includes('Connect your own email provider API key or SMTP to send outreach directly'),
      true
    );
    assert.equal(
      appJsxContent.includes('Connect your own email provider API key or SMTP credentials inside GhostLead to send outreach emails directly without leaving the product or paying for a separate sending tool'),
      true
    );

    // Alternating layout and mock styling
    assert.equal(appJsxContent.includes('bg-emerald-500/20 blur-3xl'), true);
    assert.equal(appJsxContent.includes('bg-indigo-500/20 blur-3xl'), true);
    assert.equal(appJsxContent.includes('Row 5: Phone Number Enrichment'), true);
    assert.equal(appJsxContent.includes('Row 6: Built-in Email Sending / BYO API Key'), true);
  });

  it('Live SaaS CTA Banner: Renders live product headline, subtext, and app.ghostlead.co link', () => {
    assert.equal(ltdBannerContent.includes('Ready to verify your next outbound list?'), true);
    assert.equal(ltdBannerContent.includes('Start Free on GhostLead →'), true);
    assert.equal(ltdBannerContent.includes('https://app.ghostlead.co'), true);
    assert.equal(ltdBannerContent.includes('Lock Your Lifetime Founder Access for $0 Today'), false);
  });
});

describe('Sandbox Pattern-Only Candidates, 24h Quota, Copy & Waitlist Flag', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');
  const waitlistStatsPath = path.join(repoRoot, 'src', 'lib', 'waitlistStats.js');
  const waitlistStatsContent = fs.readFileSync(waitlistStatsPath, 'utf8');
  const envExamplePath = path.join(repoRoot, '.env.example');
  const envExampleContent = fs.readFileSync(envExamplePath, 'utf8');

  it('normalizeFindEmailResult keeps all 6 candidates and patternOrder for a pattern_only response', () => {
    const serverPayload = {
      ok: true,
      domain: 'stripe.com',
      fullName: 'Patrick Collison',
      verification: 'pattern_only',
      patternOrder: ['first.last', 'first', 'flast', 'firstlast', 'first_last', 'f.last'],
      candidates: [
        { email: 'patrick.collison@stripe.com', pattern: 'first.last' },
        { email: 'patrick@stripe.com', pattern: 'first' },
        { email: 'pcollison@stripe.com', pattern: 'flast' },
        { email: 'patrickcollison@stripe.com', pattern: 'firstlast' },
        { email: 'patrick_collison@stripe.com', pattern: 'first_last' },
        { email: 'p.collison@stripe.com', pattern: 'f.last' },
      ],
    };

    const normalized = normalizeFindEmailResult(serverPayload, 'Patrick Collison', 'stripe.com');
    assert.equal(normalized.candidates.length, 6);
    assert.deepEqual(normalized.candidates, serverPayload.candidates);
    assert.deepEqual(normalized.patternOrder, serverPayload.patternOrder);
    assert.equal(normalized.fullName, 'Patrick Collison');
    assert.equal(normalized.domain, 'stripe.com');
  });

  it('pattern_only response with candidates gates out Not found / Undeliverable and presents candidate section', () => {
    const patternOnlyWithCandidates = normalizeFindEmailResult({
      ok: true,
      domain: 'stripe.com',
      fullName: 'Patrick Collison',
      verification: 'pattern_only',
      patternOrder: ['first.last', 'first'],
      candidates: [
        { email: 'patrick.collison@stripe.com', pattern: 'first.last' },
        { email: 'patrick@stripe.com', pattern: 'first' },
      ],
    });

    const deliverability = classifyEmailDeliverability(patternOnlyWithCandidates);
    assert.equal(deliverability.isPatternOnly, true);
    assert.equal(deliverability.isDeliverable, false);
    assert.equal(deliverability.isUndeliverable, false);

    const presentation = getFindEmailPresentation(patternOnlyWithCandidates);
    assert.equal(presentation.isPatternOnly, true);
    assert.equal(presentation.note, PATTERN_ONLY_NOTE);

    assert.equal(appJsxContent.includes('!isPatternOnly && isUndeliverable'), true);
    assert.equal(
      appJsxContent.includes(
        '!isPatternOnly && !isCatchAllOrRisky && !isDeliverable && !emailResult.found && !hasCandidate'
      ),
      true
    );
    assert.equal(appJsxContent.includes('Likely email formats (not verified)'), true);
    assert.equal(appJsxContent.includes('Suggested Corporate Format'), true);
    assert.equal(appJsxContent.includes('Most common format'), false);
    assert.equal(appJsxContent.includes('PATTERN_ONLY_NOTE'), true);

    const patternOnlyStart = appJsxContent.indexOf('{/* 0. PATTERN-ONLY CANDIDATE LIST STATE */}');
    const patternOnlyEnd = appJsxContent.indexOf('{/* 1. DELIVERABLE / FOUND STATE */}');
    assert.notEqual(patternOnlyStart, -1, 'Pattern-only block start marker must exist');
    assert.notEqual(patternOnlyEnd, -1, 'Pattern-only block end marker must exist');
    const patternOnlyBlock = appJsxContent.slice(patternOnlyStart, patternOnlyEnd);

    // Primary candidate row only (no plain-text candidatesList.map)
    assert.equal(patternOnlyBlock.includes('candidatesList[0].email'), true);
    assert.equal(patternOnlyBlock.includes('handleCopyEmail(candidatesList[0].email)'), true);
    assert.equal(patternOnlyBlock.includes('candidatesList.map'), false);
    assert.equal(patternOnlyBlock.includes('candidate.email'), false);

    // Locked/blurred preview for remaining candidates (candidatesList.slice(1))
    assert.equal(patternOnlyBlock.includes('candidatesList.length > 1'), true);
    assert.equal(patternOnlyBlock.includes('candidatesList.slice(1)'), true);
    assert.equal(patternOnlyBlock.includes('select-none'), true);
    assert.equal(patternOnlyBlock.includes('blur-[4px]'), true);
    assert.equal(patternOnlyBlock.includes('aria-hidden="true"'), true);
    assert.equal(patternOnlyBlock.includes('••••••@${targetDomain}'), true);

    // CTA links directly to live app (no pre-booking modal or ($0) copy)
    assert.match(
      patternOnlyBlock,
      /href="https:\/\/app\.ghostlead\.co"[\s\S]{0,700}?Verify Exact Inbox in GhostLead →/
    );
    assert.equal(patternOnlyBlock.includes('openModal'), false);
    assert.equal(patternOnlyBlock.includes('($0)'), false);

    // New badge/locked-preview/CTA copy avoids forbidden deliverability words
    const lockedSectionStart = patternOnlyBlock.indexOf('Suggested Corporate Format');
    const lockedSectionText = patternOnlyBlock.slice(lockedSectionStart);
    for (const forbidden of [
      'deliverable',
      'undeliverable',
      'bounce',
      'mailbox',
      'verified',
      'Verified',
    ]) {
      assert.equal(
        lockedSectionText.includes(forbidden),
        false,
        `Pattern-only primary/locked UI copy must not contain "${forbidden}"`
      );
    }
  });

  it('pattern_only response with empty candidates renders honest empty message instead of Not found / Undeliverable', () => {
    const emptyPatternOnly = normalizeFindEmailResult({
      ok: true,
      domain: 'stripe.com',
      fullName: 'Patrick Collison',
      verification: 'pattern_only',
      patternOrder: [],
      candidates: [],
    });

    const deliverability = classifyEmailDeliverability(emptyPatternOnly);
    assert.equal(deliverability.isPatternOnly, true);
    assert.equal(deliverability.isUndeliverable, false);

    assert.equal(
      appJsxContent.includes('No common email format could be generated for this name.'),
      true
    );
  });

  it('sandbox section copy removes forbidden jargon and uses plain updated labels', () => {
    const sandboxStart = appJsxContent.indexOf('/* Console Header */');
    const sandboxEnd = appJsxContent.indexOf('5. FEATURES SECTION');
    assert.notEqual(sandboxStart, -1, 'Sandbox section start marker must exist');
    assert.notEqual(sandboxEnd, -1, 'Features section end marker must exist');
    const sandboxSection = appJsxContent.slice(sandboxStart, sandboxEnd);

    const requiredCopy = [
      'Find likely email formats for any company',
      'Free checks left:',
      'Free checks reset in',
      'Likely email formats',
      'Finding likely formats...',
      'Checking company domain',
      'Building likely formats',
      'Building likely formats for this name',
      'Working...',
      'Domain email setup check',
      'Domain format',
      'Mail server lookup',
      'Email provider detection',
    ];
    for (const text of requiredCopy) {
      assert.equal(sandboxSection.includes(text), true, `Sandbox must include "${text}"`);
    }

    const forbiddenJargon = [
      'Radar',
      'Step 1',
      'Step 2',
      'Step 3',
      'Pattern Intelligence',
      'UI Demo',
      'UI demo',
      'Discovering',
      'Matching...',
      'today',
      'tomorrow',
      'openModal',
      'openLimitGateModal',
      '($0)',
      'Lock Founder Access',
      'Join Launch Waitlist',
      'Join Waitlist',
      'Claim your Lifetime Deal',
    ];
    for (const term of forbiddenJargon) {
      assert.equal(sandboxSection.includes(term), false, `Sandbox must not include "${term}"`);
    }

    assert.equal(sandboxSection.includes('Start Free in GhostLead →'), true);
    assert.equal(
      sandboxSection.includes(
        "You&apos;ve used all 5 free checks. Create a free GhostLead account to continue verifying emails and exporting leads."
      ),
      true
    );
    assert.equal(sandboxSection.includes('https://app.ghostlead.co'), true);

    assert.equal(SANDBOX_MESSAGES.QUOTA_EXCEEDED.toLowerCase().includes('today'), false);
    assert.equal(SANDBOX_MESSAGES.QUOTA_EXCEEDED.toLowerCase().includes('tomorrow'), false);
  });

  it('SANDBOX_WINDOW_MS equals 24 hours and replaces SIX_HOURS_MS', () => {
    assert.equal(appJsxContent.includes('SIX_HOURS_MS'), false);
    const match = appJsxContent.match(/const\s+SANDBOX_WINDOW_MS\s*=\s*([^;]+);/);
    assert.ok(match, 'SANDBOX_WINDOW_MS must be defined in App.jsx');
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    assert.equal(match[1].trim(), '24 * 60 * 60 * 1000');
    assert.equal(twentyFourHoursMs, 86400000);
  });

  it('waitlist stats are not fetched when VITE_WAITLIST_STATS_ENABLED is unset or not exact "true"', () => {
    assert.equal(isWaitlistStatsEnabled({}), false);
    assert.equal(isWaitlistStatsEnabled({ VITE_WAITLIST_STATS_ENABLED: '' }), false);
    assert.equal(isWaitlistStatsEnabled({ VITE_WAITLIST_STATS_ENABLED: 'false' }), false);
    assert.equal(isWaitlistStatsEnabled({ VITE_WAITLIST_STATS_ENABLED: 'TRUE' }), false);
    assert.equal(isWaitlistStatsEnabled({ VITE_WAITLIST_STATS_ENABLED: '1' }), false);
    assert.equal(isWaitlistStatsEnabled({ VITE_WAITLIST_STATS_ENABLED: 'true' }), true);

    assert.equal(appJsxContent.includes('const waitlistStatsEnabled = isWaitlistStatsEnabled();'), true);
    assert.equal(appJsxContent.includes('isEnabled: waitlistStatsEnabled'), true);
    assert.equal(waitlistStatsContent.includes('if (!isEnabled) {'), true);
    assert.equal(envExampleContent.includes('VITE_WAITLIST_STATS_ENABLED=false'), true);
  });
});

describe('Option 2 Live SMTP Presentation & Normalization', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');

  it('smtp_live verified hit returns Live Verified emerald presentation while preserving pattern_only guarantees', () => {
    const verifiedPayload = normalizeFindEmailResult(
      {
        ok: true,
        found: true,
        email: 'patrick@stripe.com',
        pattern: 'first',
        deliverability: 'deliverable',
        status: 'verified',
        verification: 'smtp_live',
        domain: 'stripe.com',
        fullName: 'Patrick Collison',
        candidates: [{ email: 'patrick@stripe.com', pattern: 'first' }],
        patternOrder: ['first.last', 'first'],
      },
      'Patrick Collison',
      'stripe.com'
    );

    const state = classifyEmailDeliverability(verifiedPayload);
    assert.equal(state.isDeliverable, true);
    assert.equal(state.isLiveVerified, true);
    assert.equal(state.isPatternOnly, false);
    assert.equal(state.isCatchAllOrRisky, false);
    assert.equal(state.isUndeliverable, false);

    const presentation = getFindEmailPresentation(verifiedPayload);
    assert.equal(presentation.isPatternOnly, false);
    assert.equal(presentation.isLiveVerified, true);
    assert.equal(presentation.badgeLabel, 'Live Verified');
    assert.equal(presentation.sectionLabel, 'Verified Business Email');
    assert.equal(
      presentation.footerHeadline,
      'Mailbox confirmed active via live mail-server check.'
    );
    assert.equal(
      presentation.footerBody,
      'Export verified leads directly inside the GhostLead Dashboard & Chrome Extension.'
    );

    assert.equal(appJsxContent.includes('presentation.isLiveVerified'), true);
    assert.equal(appJsxContent.includes('bg-emerald-50 border-emerald-200/70 text-emerald-700'), true);
  });

  it('smtp_live catch-all caps candidates to single top candidate without enumerating patterns', () => {
    const catchAllPayload = normalizeFindEmailResult(
      {
        ok: true,
        found: false,
        email: 'patrick.collison@stripe.com',
        pattern: 'first.last',
        deliverability: 'catch_all',
        isCatchAll: true,
        verification: 'smtp_live',
        domain: 'stripe.com',
        fullName: 'Patrick Collison',
        candidates: [
          { email: 'patrick.collison@stripe.com', pattern: 'first.last' },
          { email: 'patrick@stripe.com', pattern: 'first' },
        ],
        patternOrder: ['first.last', 'first'],
      },
      'Patrick Collison',
      'stripe.com'
    );

    const state = classifyEmailDeliverability(catchAllPayload);
    assert.equal(state.isCatchAll, true);
    assert.equal(state.isCatchAllOrRisky, true);
    assert.equal(state.isLiveVerified, false);
    assert.equal(state.isDeliverable, false);
    assert.equal(catchAllPayload.candidates.length, 1);
    assert.equal(catchAllPayload.email, 'patrick.collison@stripe.com');

    const presentation = getFindEmailPresentation(catchAllPayload);
    assert.equal(presentation.isLiveVerified, false);
    assert.equal(presentation.badgeLabel, 'Catch-All / Risky');
  });

  it('smtp_live undeliverable maps cleanly to isUndeliverable and strips any stray candidates', () => {
    const undeliverablePayload = normalizeFindEmailResult(
      {
        ok: true,
        found: false,
        email: null,
        pattern: null,
        deliverability: 'undeliverable',
        status: 'undeliverable',
        verification: 'smtp_live',
        domain: 'dead-company.com',
        fullName: 'Patrick Collison',
        candidates: [{ email: 'stray@dead-company.com', pattern: 'first' }],
        patternOrder: ['first.last', 'first'],
      },
      'Patrick Collison',
      'dead-company.com'
    );

    assert.deepEqual(undeliverablePayload.candidates, []);
    assert.equal(undeliverablePayload.email, null);
    assert.equal(undeliverablePayload.found, false);

    const state = classifyEmailDeliverability(undeliverablePayload);
    assert.equal(state.isUndeliverable, true);
    assert.equal(state.isDeliverable, false);
    assert.equal(state.isLiveVerified, false);
    assert.equal(state.isPatternOnly, false);

    const presentation = getFindEmailPresentation(undeliverablePayload);
    assert.equal(presentation.badgeLabel, 'Not found / Undeliverable');
  });

  it('pattern_only fallback (capacity, inconclusive, mx_unavailable) keeps Option 1 unverified labels and zero verified claims', () => {
    for (const reason of ['capacity', 'inconclusive', 'mx_unavailable']) {
      const fallback = normalizeFindEmailResult(
        {
          ok: true,
          domain: 'stripe.com',
          fullName: 'Patrick Collison',
          verification: 'pattern_only',
          reason,
          candidates: [
            { email: 'patrick.collison@stripe.com', pattern: 'first.last' },
            { email: 'patrick@stripe.com', pattern: 'first' },
          ],
          patternOrder: ['first.last', 'first'],
        },
        'Patrick Collison',
        'stripe.com'
      );

      const state = classifyEmailDeliverability(fallback);
      assert.equal(state.isPatternOnly, true);
      assert.equal(state.isLiveVerified, false);
      assert.equal(state.isDeliverable, false);

      const presentation = getFindEmailPresentation(fallback);
      assert.equal(presentation.isPatternOnly, true);
      assert.equal(presentation.isLiveVerified, false);
      assert.equal(presentation.badgeLabel, PATTERN_ONLY_LABEL);
      assert.equal(presentation.footerHeadline, 'Pattern suggestion only.');
      const text = `${presentation.badgeLabel} ${presentation.sectionLabel} ${presentation.footerHeadline} ${presentation.footerBody}`;
      assert.equal(text.includes('Verified'), false);
      assert.equal(text.includes('deliverable'), false);
      assert.equal(text.includes('mailbox'), false);
    }
  });
});
