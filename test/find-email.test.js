import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PATTERN_ONLY_LABEL,
  PATTERN_ONLY_NOTE,
  classifyEmailDeliverability,
  extractSingleTopCandidate,
  getFindEmailPresentation,
  normalizeFindEmailResult,
} from '../src/lib/findEmailResult.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const appJsxPath = path.join(repoRoot, 'src', 'App.jsx');

describe('Find Email Sandbox - Requirements Verification', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');

  it('Requirement 1: Input Support allows single names and full names, sending { fullName: trimmedName, domain: cleanDomain }', () => {
    // Verifies trimmedName and cleanDomain are created and sent
    assert.equal(
      appJsxContent.includes('fullName: trimmedName'),
      true,
      'Must send { fullName: trimmedName, domain: cleanDomain }'
    );
    assert.equal(
      appJsxContent.includes('domain: cleanDomain'),
      true,
      'Must send domain: cleanDomain'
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

  it('Founder Scarcity Card: Reflects 100 capped slots for Waves 1 & 2 and open Wave 3 with 72-hour window', () => {
    const notice = 'Wave 1 and Wave 2 have 100 capped slots total, while Wave 3 is open for registration after Wave 2 with no slot cap—provided users complete their LTD purchase within 3 days (72 hours) of launch, after which the Lifetime Deal offer closes permanently.';
    assert.equal(ltdBannerContent.includes(notice), true);
    assert.equal(appJsxContent.includes(notice), true);
    assert.equal(ltdBannerContent.includes('Lock Your Lifetime Founder Access for $0 Today'), true);
  });
});
