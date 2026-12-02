import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractAttributionParams,
  appendAttributionParams,
  getSignupUrl,
  isSignupHref,
  generatePrebookingReferralCode,
  generateGhostleadCode,
  extractCleanPromoCode,
  buildLandingReferralLink,
  copyTextToClipboard,
  normalizeReferralCode,
  isValidReferralCode,
  normalizePromoCode,
  isValidPromoCode,
} from '../src/lib/referralLinks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

describe('Referral & Promo Parameter Preservation', () => {
  it('extracts trimmed non-empty ref and promo query parameters', () => {
    assert.deepEqual(extractAttributionParams('?ref=ALICE123&promo=FOUNDER50&utm_source=x'), {
      ref: 'ALICE123',
      promo: 'FOUNDER50',
    });
    assert.deepEqual(extractAttributionParams('?ref=%20%20&promo='), {
      ref: null,
      promo: null,
    });
    assert.deepEqual(extractAttributionParams(''), {
      ref: null,
      promo: null,
    });
  });

  it('forwards ?ref= and ?promo= onto /signup and https://app.ghostlead.co/signup URLs', () => {
    const search = '?ref=GHOST777&promo=FOUNDER50&utm_campaign=launch';

    assert.equal(
      getSignupUrl('/signup', search),
      '/signup?ref=GHOST777&promo=FOUNDER50'
    );
    assert.equal(
      getSignupUrl('https://app.ghostlead.co/signup', search),
      'https://app.ghostlead.co/signup?ref=GHOST777&promo=FOUNDER50'
    );
    assert.equal(
      appendAttributionParams('https://app.ghostlead.co/signup?source=hero#form', '?promo=SAVE20'),
      'https://app.ghostlead.co/signup?source=hero&promo=SAVE20#form'
    );
    assert.equal(
      appendAttributionParams('https://app.ghostlead.co/signup?ref=EXPLICIT', '?ref=OTHER&promo=SAVE20'),
      'https://app.ghostlead.co/signup?ref=EXPLICIT&promo=SAVE20'
    );
    assert.equal(
      appendAttributionParams('/pricing#plans', '?ref=GHOST777'),
      '/pricing?ref=GHOST777#plans'
    );
    assert.equal(
      appendAttributionParams('/#sandbox', '?ref=GHOST777&promo=FOUNDER50'),
      '/?ref=GHOST777&promo=FOUNDER50#sandbox'
    );
  });

  it('leaves target URL untouched when neither ref nor promo is present', () => {
    assert.equal(getSignupUrl('https://app.ghostlead.co/signup', ''), 'https://app.ghostlead.co/signup');
    assert.equal(getSignupUrl('/signup', '?utm_source=x'), '/signup');
  });

  it('identifies /signup and app.ghostlead.co/signup links accurately', () => {
    assert.equal(isSignupHref('/signup'), true);
    assert.equal(isSignupHref('/signup?plan=pro'), true);
    assert.equal(isSignupHref('https://app.ghostlead.co/signup'), true);
    assert.equal(isSignupHref('https://app.ghostlead.co/signup/'), true);
    assert.equal(isSignupHref('/pricing'), false);
    assert.equal(isSignupHref('https://x.com/GhostLeadHQ'), false);
    assert.equal(isSignupHref('mailto:contact@ghostlead.co'), false);
  });

  it('source-guard compliance and SPA navigation preservation in App.jsx', () => {
    const filesToCheck = [
      path.join(repoRoot, 'src', 'lib', 'referralLinks.js'),
      path.join(repoRoot, 'src', 'App.jsx'),
      path.join(repoRoot, 'src', 'components', 'Navbar.jsx'),
      path.join(repoRoot, 'src', 'components', 'Footer.jsx'),
      path.join(repoRoot, 'src', 'components', 'DfyAgencySection.jsx'),
      path.join(repoRoot, 'src', 'components', 'PrebookingReferralSection.jsx'),
    ];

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
          `Forbidden token "${token}" found in ${path.relative(repoRoot, filePath)}`
        );
      }
    }

    const appJsxContent = fs.readFileSync(path.join(repoRoot, 'src', 'App.jsx'), 'utf8');
    assert.equal(appJsxContent.includes('appendAttributionParams('), true);
    assert.equal(appJsxContent.includes('isSignupHref('), true);
    assert.equal(appJsxContent.includes('PrebookingReferralSection'), true);
  });

  it('generates branded GHOSTLEAD<digits> codes with crypto.getRandomValues and Math.random fallback', () => {
    const generated = new Set();
    for (let i = 0; i < 50; i += 1) {
      const code4 = generateGhostleadCode(4);
      assert.match(code4, /^GHOSTLEAD\d{4}$/);
      generated.add(code4);

      const code5 = generateGhostleadCode(5);
      assert.match(code5, /^GHOSTLEAD\d{5}$/);
    }
    assert.ok(generated.size > 10, 'Generated codes should be varied');

    // Deterministic email prebooking helper also uses GHOSTLEAD<4 digits> format
    const code1 = generatePrebookingReferralCode('Founder@Company.com');
    const code2 = generatePrebookingReferralCode('  founder@company.com  ');
    assert.equal(code1, code2);
    assert.match(code1, /^GHOSTLEAD\d{4}$/);
    assert.equal(code1.toLowerCase().includes('founder'), false);
    assert.equal(code1.toLowerCase().includes('company'), false);
    assert.equal(generatePrebookingReferralCode('invalid-email'), '');
  });

  it('extractCleanPromoCode strips https://, domain, path, and ?promo= / ?ref= wrappers', () => {
    assert.equal(extractCleanPromoCode('ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('  GHOSTLEAD4829  '), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('https://ghostlead.co/?promo=GHOSTLEAD4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('https://ghostlead.co/?ref=GHOSTLEAD7391'), 'GHOSTLEAD7391');
    assert.equal(
      extractCleanPromoCode('https://ghostlead.co/?utm_source=x&promo=ghostlead4829#pricing'),
      'GHOSTLEAD4829'
    );
    assert.equal(extractCleanPromoCode('ghostlead.co/?promo=ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('/?promo=ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('?promo=ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('promo=ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('https://ghostlead.co/promo/ghostlead4829'), 'GHOSTLEAD4829');
    assert.equal(extractCleanPromoCode('https://ghostlead.co/'), '');
    assert.equal(extractCleanPromoCode(''), '');
    assert.equal(extractCleanPromoCode(null), '');
  });

  it('PrebookingReferralSection and App.jsx display and copy only clean codes (no https:// URLs)', async () => {
    const sectionContent = fs.readFileSync(
      path.join(repoRoot, 'src', 'components', 'PrebookingReferralSection.jsx'),
      'utf8'
    );
    assert.equal(
      sectionContent.includes('+2,000 credits for you + 1,000 credits for your friend when they grab an LTD'),
      true
    );
    assert.equal(sectionContent.includes('activeRef'), true);
    assert.equal(sectionContent.includes('activePromo'), true);
    assert.equal(sectionContent.includes('normalizeReferralCode'), true);
    assert.equal(sectionContent.includes('extractCleanPromoCode'), true);
    assert.equal(sectionContent.includes('Copy Code'), true);
    assert.equal(sectionContent.includes('Copied'), true);
    assert.equal(sectionContent.includes('Your Instant Referral Code'), true);
    assert.equal(sectionContent.includes('Copy Link'), false);

    const appJsxContent = fs.readFileSync(path.join(repoRoot, 'src', 'App.jsx'), 'utf8');
    assert.equal(appJsxContent.includes('generateGhostleadCode'), true);
    assert.equal(appJsxContent.includes('extractCleanPromoCode'), true);
    assert.equal(appJsxContent.includes('buildLandingReferralLink'), false);
    assert.equal(appJsxContent.includes('Copy Link'), false);
    assert.equal(appJsxContent.includes('Copy Code'), true);
    assert.equal(appJsxContent.includes('Your copyable referral code'), true);

    // Clipboard copy helper copies clean extracted code with no https://
    let copiedText = '';
    const originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        clipboard: {
          writeText: async (txt) => {
            copiedText = txt;
          },
        },
      },
      configurable: true,
    });
    try {
      const clean = extractCleanPromoCode('https://ghostlead.co/?ref=GHOSTLEAD4829');
      const ok = await copyTextToClipboard(clean);
      assert.equal(ok, true);
      assert.equal(copiedText, 'GHOSTLEAD4829');
      assert.equal(copiedText.includes('https://'), false);
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: originalNavigator,
        configurable: true,
      });
    }
  });

  it('normalizes raw referral codes and extracts clean uppercase codes from full referral URLs', () => {
    assert.equal(normalizeReferralCode('gllwt8yogd'), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('  gllwt8yogd  '), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('https://ghostlead.co/?ref=GLLWT8YOGD'), 'GLLWT8YOGD');
    assert.equal(
      normalizeReferralCode('  https://ghostlead.co/?utm_source=x&ref=gllwt8yogd&promo=FOUNDER50#pricing  '),
      'GLLWT8YOGD'
    );
    assert.equal(normalizeReferralCode('ghostlead.co/?ref=gllwt8yogd'), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('/?ref=gllwt8yogd'), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('?ref=gllwt8yogd'), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('ref=gllwt8yogd'), 'GLLWT8YOGD');
    assert.equal(normalizeReferralCode('https://ghostlead.co/'), '');
    assert.equal(normalizeReferralCode('https://ghostlead.co/?ref='), '');
    assert.equal(normalizeReferralCode('   '), '');
    assert.equal(normalizeReferralCode(null), '');

    assert.equal(isValidReferralCode('gllwt8yogd'), true);
    assert.equal(isValidReferralCode('https://ghostlead.co/?ref=GLLWT8YOGD'), true);
    assert.equal(isValidReferralCode('https://ghostlead.co/'), false);
    assert.equal(isValidReferralCode('user@company.com'), false);
    assert.equal(isValidReferralCode('ab'), false);

    assert.deepEqual(extractAttributionParams('?ref=gllwt8yogd&promo=FOUNDER50'), {
      ref: 'GLLWT8YOGD',
      promo: 'FOUNDER50',
    });
    assert.equal(
      buildLandingReferralLink('https://ghostlead.co/?ref=gllwt8yogd'),
      'https://ghostlead.co/?ref=GLLWT8YOGD'
    );
  });

  it('App.jsx pre-booking modal prevents viewport overflow and shows live normalized referral feedback', () => {
    const appJsxContent = fs.readFileSync(path.join(repoRoot, 'src', 'App.jsx'), 'utf8');
    assert.equal(appJsxContent.includes('flex items-center justify-center p-4 overflow-y-auto'), true);
    assert.equal(appJsxContent.includes('max-h-[90vh] overflow-y-auto my-auto'), true);
    assert.equal(appJsxContent.includes('md:max-h-none'), false);
    assert.equal(appJsxContent.includes('md:overflow-visible'), false);
    assert.equal(appJsxContent.includes('normalizeReferralCode('), true);
    assert.equal(appJsxContent.includes('isValidReferralCode('), true);
    assert.equal(appJsxContent.includes('prebooking-referral-applied-pill'), true);
    assert.equal(appJsxContent.includes('bonus credits unlock when you grab an LTD.'), true);
    assert.equal(appJsxContent.includes('(+1,000 LTD bonus)'), true);
    assert.equal(appJsxContent.includes('(+2,000 LTD bonus)'), true);
  });

  it('normalizes creator/newsletter/admin promo codes and surfaces +2,000 bonus credits copy', () => {
    assert.equal(normalizePromoCode('  alex_yt '), 'ALEX_YT');
    assert.equal(normalizePromoCode('https://ghostlead.co/?promo=news50&ref=friend1'), 'NEWS50');
    assert.equal(normalizePromoCode('/?promo=creator20'), 'CREATOR20');
    assert.equal(normalizePromoCode('   '), '');
    assert.equal(isValidPromoCode('alex_yt'), true);
    assert.equal(isValidPromoCode('ab'), false);
    assert.deepEqual(extractAttributionParams('?promo=creator20'), {
      ref: null,
      promo: 'CREATOR20',
    });

    const sectionContent = fs.readFileSync(
      path.join(repoRoot, 'src', 'components', 'PrebookingReferralSection.jsx'),
      'utf8'
    );
    assert.equal(sectionContent.includes('normalizePromoCode'), true);
    assert.equal(sectionContent.includes('+2,000 bonus credits unlock when you grab an LTD'), true);
  });
});
