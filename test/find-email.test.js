import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

  it('Requirement 2: Result Card State - Deliverable / Verified Mailbox (found: true & email present)', () => {
    assert.equal(
      appJsxContent.includes('isDeliverable'),
      true,
      'Must determine deliverable state'
    );
    // Verified email displayed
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
    // deliverability: 'deliverable' / SMTP Verified badge
    assert.equal(
      appJsxContent.includes('SMTP Verified'),
      true,
      'Must display SMTP Verified badge'
    );
    assert.equal(
      appJsxContent.includes('deliverable'),
      true,
      'Must include deliverable indicator'
    );
    // Copy email button
    assert.equal(
      appJsxContent.includes('handleCopyEmail(emailResult.email)'),
      true,
      'Must have one-click copy button for verified email'
    );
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
    // CTA to verify/export in GhostLead
    assert.equal(
      appJsxContent.includes('Verify / Export in GhostLead'),
      true,
      'Must include CTA to verify/export in GhostLead'
    );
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
