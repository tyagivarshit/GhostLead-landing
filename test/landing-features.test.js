import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const appJsxPath = path.join(repoRoot, 'src', 'App.jsx');
const ltdBannerPath = path.join(repoRoot, 'src', 'components', 'LtdBanner.jsx');
const prebookingReferralPath = path.join(repoRoot, 'src', 'components', 'PrebookingReferralSection.jsx');
const pricingPath = path.join(repoRoot, 'src', 'components', 'Pricing.jsx');
const timelineNotePath = path.join(repoRoot, 'src', 'components', 'PrebookingTimelineNote.jsx');

describe('Landing Page - Feature Cards and Founder Scarcity Requirements', () => {
  const appJsxContent = fs.readFileSync(appJsxPath, 'utf8');
  const ltdBannerContent = fs.readFileSync(ltdBannerPath, 'utf8');

  it('Requirement 1 - Card 1 (Phone Number Enrichment): Content, badging, and credit semantics', () => {
    // Phone Number Enrichment badge pill
    assert.equal(
      appJsxContent.includes('Phone Number Enrichment • Pay on Match Only'),
      true,
      'Card 1 must include Phone Number Enrichment badge pill'
    );

    // Bold headline
    assert.equal(
      appJsxContent.includes('Find verified direct dials and mobile numbers alongside leads'),
      true,
      'Card 1 must include headline highlighting direct dials and mobile numbers alongside leads'
    );

    // Description highlighting charging credits only when a valid number is matched
    assert.equal(
      appJsxContent.includes('charges credits only when a valid number is matched'),
      true,
      'Card 1 must highlight charging credits only when a valid number is matched'
    );

    // Checkmark bullet list pattern
    assert.equal(
      appJsxContent.includes('Direct dials and mobile phone numbers verified alongside leads'),
      true,
      'Card 1 must include bullet for direct dials and mobile verification'
    );
    assert.equal(
      appJsxContent.includes('Fair credit usage: credits charged only when a valid number is matched'),
      true,
      'Card 1 must include bullet reinforcing pay-on-match credit policy'
    );
    assert.equal(
      appJsxContent.includes('Standard E.164 phone formatting ready for one-click power dialers and CRMs'),
      true,
      'Card 1 must include bullet for E.164 dialer readiness'
    );

    // Dark mock-UI card styling and soft glow
    assert.equal(
      appJsxContent.includes('bg-emerald-500/20 blur-3xl'),
      true,
      'Card 1 must have soft glow styling'
    );
    assert.equal(
      appJsxContent.includes('Phone Verification • Active'),
      true,
      'Card 1 mock UI must show phone verification status pill'
    );
    assert.equal(
      appJsxContent.includes('0 Credits Charged ($0)'),
      true,
      'Card 1 mock UI must demonstrate 0 credits charged for unmatched lines'
    );
  });

  it('Requirement 1 - Card 2 (Built-in Email Sending / BYO API Key): Content, badging, and direct outreach', () => {
    // Badge pill
    assert.equal(
      appJsxContent.includes('Built-in Email Sending • BYO API Key &amp; SMTP') ||
        appJsxContent.includes('Built-in Email Sending • BYO API Key & SMTP'),
      true,
      'Card 2 must include Built-in Email Sending / BYO API Key badge pill'
    );

    // Bold headline
    assert.equal(
      appJsxContent.includes('Connect your own email provider API key or SMTP to send outreach directly'),
      true,
      'Card 2 must include headline for connecting email provider API key or SMTP'
    );

    // Description highlighting connecting email provider API key or SMTP credentials to send outreach without leaving or paying for separate tool
    assert.equal(
      appJsxContent.includes('Connect your own email provider API key or SMTP credentials inside GhostLead to send outreach emails directly without leaving the product or paying for a separate sending tool'),
      true,
      'Card 2 must highlight sending outreach directly without separate sending tool'
    );

    // Checkmark bullet list pattern
    assert.equal(
      appJsxContent.includes('Connect your own API key (SendGrid, Postmark, Resend, Mailgun) or custom SMTP'),
      true,
      'Card 2 must list provider API keys and custom SMTP'
    );
    assert.equal(
      appJsxContent.includes('Send outreach emails directly without leaving the product or paying for a separate sending tool'),
      true,
      'Card 2 must include bullet for direct sending without separate sending tool'
    );

    // Dark mock-UI card styling and soft glow
    assert.equal(
      appJsxContent.includes('bg-indigo-500/20 blur-3xl'),
      true,
      'Card 2 must have soft glow styling'
    );
    assert.equal(
      appJsxContent.includes('Outreach Dispatch Engine'),
      true,
      'Card 2 mock UI must show outreach dispatch engine header'
    );
    assert.equal(
      appJsxContent.includes('Connected: BYO SMTP / API Key'),
      true,
      'Card 2 mock UI must display connected BYO SMTP / API Key card'
    );
    assert.equal(
      appJsxContent.includes('Zero 3rd-Party Sending Fees'),
      true,
      'Card 2 mock UI must display Zero 3rd-Party Sending Fees guarantee'
    );
  });

  it('Requirement 1 - Alternating Left/Right Rhythm across all 6 feature rows', () => {
    // Row 1: Copy Left, Mock Right
    assert.equal(
      appJsxContent.includes('Row 1: Zero Ban Risk'),
      true,
      'Row 1 must be present'
    );

    // Row 2: Mock Left, Copy Right
    assert.equal(
      appJsxContent.includes('Row 2: Auto-Mapped Headers'),
      true,
      'Row 2 must be present'
    );

    // Row 3: Copy Left, Mock Right
    assert.equal(
      appJsxContent.includes('Row 3: Sub-100ms Diagnostics'),
      true,
      'Row 3 must be present'
    );

    // Row 4: Mock Left, Copy Right
    assert.equal(
      appJsxContent.includes('Row 4: ZERO WASTE'),
      true,
      'Row 4 must be present'
    );

    // Row 5 (Card 1): Copy Left, Mock Right (flex-col lg:flex-row)
    assert.equal(
      appJsxContent.includes('{/* Row 5: Phone Number Enrichment */}'),
      true,
      'Row 5 comment must be present'
    );

    // Row 6 (Card 2): Mock Left, Copy Right (flex-col lg:flex-row-reverse)
    assert.equal(
      appJsxContent.includes('{/* Row 6: Built-in Email Sending / BYO API Key */}'),
      true,
      'Row 6 comment must be present'
    );

    // Feature section comment updated to 6 rows
    assert.equal(
      appJsxContent.includes('5. FEATURES SECTION (6 ALTERNATING ZIG-ZAG ROWS)'),
      true,
      'Feature section title should reflect 6 alternating zig-zag rows'
    );
  });

  it('Requirement 2 - Bottom dark CTA banner reflects live SaaS messaging and links to app.ghostlead.co', () => {
    assert.equal(
      ltdBannerContent.includes('Ready to verify your next outbound list?'),
      true,
      'LtdBanner.jsx must render headline "Ready to verify your next outbound list?"'
    );
    assert.equal(
      ltdBannerContent.includes('Connect to GhostLead and verify corporate mailboxes with real-time SMTP and DNS checks before you hit send.'),
      true,
      'LtdBanner.jsx must render live SaaS subtext'
    );
    assert.equal(
      ltdBannerContent.includes('Start Free on GhostLead →'),
      true,
      'LtdBanner.jsx must render "Start Free on GhostLead →" button'
    );
    assert.equal(
      ltdBannerContent.includes('https://app.ghostlead.co'),
      true,
      'LtdBanner.jsx must link directly to https://app.ghostlead.co'
    );
    assert.equal(ltdBannerContent.includes('Non-Expiring Credits'), true);
    assert.equal(ltdBannerContent.includes('Zero-Bounce Protection'), true);
    assert.equal(ltdBannerContent.includes('Instant Access'), true);

    assert.equal(ltdBannerContent.includes('STRICT SCARCITY'), false);
    assert.equal(ltdBannerContent.includes('Lock Your Lifetime Founder Access for $0 Today'), false);
    assert.equal(ltdBannerContent.includes('72-Hour Purchase Window'), false);
    assert.equal(ltdBannerContent.includes('PrebookingTimelineNote'), false);
    assert.equal(appJsxContent.includes('Wave 1 and Wave 2 have 100 capped slots total'), false);
  });

  it('Referral card uses live product copy and Pre-booking timeline note is omitted from live landing cards', () => {
    const timelineNoteContent = fs.readFileSync(timelineNotePath, 'utf8');
    const prebookingReferralContent = fs.readFileSync(prebookingReferralPath, 'utf8');
    const pricingContent = fs.readFileSync(pricingPath, 'utf8');

    assert.equal(timelineNoteContent.includes('<button'), false);
    assert.equal(timelineNoteContent.includes('<a '), false);

    assert.equal(prebookingReferralContent.includes('PRE-BOOKING &amp; LTD REFERRAL REWARDS'), false);
    assert.equal(prebookingReferralContent.includes('REFERRAL REWARDS'), true);
    assert.equal(prebookingReferralContent.includes('Get Referral Code'), true);
    assert.equal(prebookingReferralContent.includes('https://app.ghostlead.co'), true);
    assert.equal(prebookingReferralContent.includes('PrebookingTimelineNote'), false);
    assert.equal(ltdBannerContent.includes('PrebookingTimelineNote'), false);

    assert.equal(appJsxContent.includes('<PrebookingTimelineNote'), true);
    assert.equal(pricingContent.includes('<PrebookingTimelineNote'), true);
  });

  it('Source-guard compliance on modified files', () => {
    const filesToCheck = [appJsxPath, ltdBannerPath, prebookingReferralPath, pricingPath, timelineNotePath];
    const forbiddenTokens = [
      ['console', '.'].join(''),
      ['local', 'Storage'].join(''),
      ['session', 'Storage'].join(''),
      ['SUPABASE', '_', 'SERVICE'].join(''),
      ['service', '_', 'role'].join(''),
    ];

    for (const filePath of filesToCheck) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const token of forbiddenTokens) {
        assert.equal(
          content.includes(token),
          false,
          `Forbidden token "${token}" found in ${path.basename(filePath)}`
        );
      }
    }
  });

  it('Chrome Web Store extension link is centralized and rendered across hero, features, CTA banner, and footer', () => {
    const constantsPath = path.join(repoRoot, 'src', 'lib', 'constants.js');
    const footerPath = path.join(repoRoot, 'src', 'components', 'Footer.jsx');
    const navbarPath = path.join(repoRoot, 'src', 'components', 'Navbar.jsx');

    const constantsContent = fs.readFileSync(constantsPath, 'utf8');
    const footerContent = fs.readFileSync(footerPath, 'utf8');
    const navbarContent = fs.readFileSync(navbarPath, 'utf8');
    const extUrl = 'https://chromewebstore.google.com/detail/ghostlead-linkedin-b2b-co/dpollmgeooiidpnffnceaejlaejibpob';

    assert.equal(constantsContent.includes(extUrl), true);
    assert.equal(constantsContent.includes('export const CHROME_EXTENSION_URL'), true);

    // URL must not be duplicated outside constants.js
    assert.equal(appJsxContent.includes(extUrl), false);
    assert.equal(ltdBannerContent.includes(extUrl), false);
    assert.equal(footerContent.includes(extUrl), false);
    assert.equal(navbarContent.includes(extUrl), false);
    assert.equal(navbarContent.includes('CHROME_EXTENSION_URL'), false);

    // Hero dual CTAs appear above the Live Sandbox
    const heroStart = appJsxContent.indexOf('Hero Dual CTA Row');
    const sandboxStart = appJsxContent.indexOf('id="sandbox"');
    assert.ok(heroStart > -1 && sandboxStart > heroStart);
    assert.equal(appJsxContent.includes('Add to Chrome — Free'), true);
    assert.equal(appJsxContent.includes('Start Free →'), true);

    // Feature Row 1 install CTA
    assert.equal(appJsxContent.includes('Install Chrome Extension →'), true);
    assert.equal(appJsxContent.includes('href={CHROME_EXTENSION_URL}'), true);

    // Bottom dark CTA secondary button
    assert.equal(ltdBannerContent.includes('href={CHROME_EXTENSION_URL}'), true);
    assert.equal(ltdBannerContent.includes('Add to Chrome'), true);
    assert.equal(ltdBannerContent.includes('Start Free on GhostLead →'), true);

    // Footer PRODUCT column link
    assert.equal(footerContent.includes('href={CHROME_EXTENSION_URL}'), true);
    assert.equal(footerContent.includes('Chrome Extension'), true);

    // Navbar remains uncluttered with Start Free → pointing to app.ghostlead.co
    assert.equal(navbarContent.includes('Start Free →'), true);
    assert.equal(navbarContent.includes('https://app.ghostlead.co'), true);
  });
});
