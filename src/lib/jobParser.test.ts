/**
 * Regression tests for jobParser edge cases found during end-to-end testing:
 *  - education regex must not match degree abbreviations inside other words
 *    (e.g. "platforms" leaking as a leaked-JD-text education snippet)
 *  - "Role — Company" / "Role | Company" header extraction
 *
 * Runs with Node's built-in test runner (registered in package.json).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJobDescription } from './jobParser.ts';

test('education parser does not match "ms" inside words like "platforms"', () => {
  const jd = `Growth Marketing Associate

Requirements:
- Experience with marketing automation platforms such as HubSpot or Marketo
- Excellent communication and stakeholder management skills
- 1-2 years of experience in digital marketing`;

  const job = parseJobDescription({ description: jd });
  // "platforms" must not be captured as an education requirement snippet.
  assert.ok(
    !/platforms such as HubSpot/i.test(job.requiredEducation ?? ''),
    `education leaked JD text: ${job.requiredEducation}`
  );
  assert.equal(job.requiredEducation ?? '', '');
});

test('education parser still captures real degree requirements', () => {
  const jd = `Backend Engineer at Nimbus Labs

Requirements:
- B.S. in Computer Science or equivalent practical experience
- 3+ years building production services`;

  const job = parseJobDescription({ description: jd });
  assert.match(job.requiredEducation ?? '', /B\.?S\.?/i);
  assert.match(job.requiredEducation ?? '', /Computer Science/i);
});

test('parses "Role — Company" em-dash header', () => {
  const jd = `Growth Marketing Associate — Canva

Canva is looking for a data-driven marketer.

Requirements:
- Hands-on experience with SEO and content marketing
- Proficiency with Google Analytics`;

  const job = parseJobDescription({ description: jd });
  assert.match(job.title, /Growth Marketing Associate/i);
  assert.equal(job.company, 'Canva');
});

test('parses "Role | Company" pipe header', () => {
  const jd = `Product Designer | Figma

We are hiring a product designer.

Requirements:
- Strong Figma prototyping skills`;

  const job = parseJobDescription({ description: jd });
  assert.match(job.title, /Product Designer/i);
  assert.equal(job.company, 'Figma');
});

test('plain hyphen "Role - Company" header also splits', () => {
  const jd = `Business Operations Analyst - Stripe

Stripe is hiring analysts.

Requirements:
- Strong SQL and modeling skills`;

  const job = parseJobDescription({ description: jd });
  assert.match(job.title, /Business Operations Analyst/i);
  assert.equal(job.company, 'Stripe');
});

test('"Role — Company Inc" line splits instead of becoming the whole company', () => {
  const jd = `Cloud Sync Test Role — FuturePath Inc

We build things.

Requirements:
- 2+ years of experience with React and TypeScript
- B.S. in Computer Science or equivalent

Responsibilities:
- Build frontend features`;

  const job = parseJobDescription({ description: jd });
  assert.match(job.title, /Cloud Sync Test Role/i);
  assert.equal(job.company, 'FuturePath Inc');
});
