/**
 * Tests for the deterministic resume text parser — most importantly the
 * name-extraction regressions (headline lines must never become the name).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResumeText } from './profileParser.ts';
import type { CandidateProfile } from '../types/profile.ts';

/** Minimal existing-profile stub — the parser only reads it for fallbacks. */
const existingProfile = {
  fullName: 'Existing User',
  email: '',
  phone: '',
  location: '',
  summary: '',
  skills: [],
  experience: [],
  education: [],
  projects: [],
  targetRoles: [],
  expectedSalaryRange: '',
} as unknown as CandidateProfile;

function parse(text: string) {
  return parseResumeText(text, existingProfile);
}

test('extracts a simple two-word name from the first line', () => {
  const result = parse('Sarah Johnson\nsarah@example.com\nAustin, TX');
  assert.equal(result.updates.fullName, 'Sarah Johnson');
});

test('headline lines are never mistaken for the name', () => {
  const headline = 'AI Builder & Founder | Generative AI | Creative Technology';
  const result = parse(`${headline}\nSarah Johnson\nsarah@example.com`);
  assert.equal(result.updates.fullName, 'Sarah Johnson');
});

test('role-labeled headlines are rejected even when a name follows', () => {
  const result = parse(
    'Full-Stack Developer & Designer\nMaria Garcia\nmaria@example.com\n+1 555 010 9999'
  );
  assert.equal(result.updates.fullName, 'Maria Garcia');
});

test('section headers and contact lines are not names', () => {
  const result = parse(
    'JOHN SMITH RESUME\njohn@smith.io\nSummary\nExperienced analyst seeking roles.'
  );
  // "JOHN SMITH RESUME" contains "resume" — rejected; email line rejected;
  // "Summary" is one word — rejected; the fallback keeps the current name.
  assert.equal(result.updates.fullName, 'Existing User');
});

test('hyphenated and apostrophe names parse correctly', () => {
  const result = parse("Mary-Jane O'Brien\nmj@example.com\nNew York, NY");
  assert.equal(result.updates.fullName, "Mary-Jane O'Brien");
});

test('marketing and design skills are recognized and categorized', () => {
  const result = parse(
    'Jamie Lee\njamie@example.com\n\nSKILLS\nSEO, Figma, Copywriting, Google Ads'
  );
  const names = (result.updates.skills ?? []).map((s) => s.name.toLowerCase());
  assert.ok(names.some((n) => n.includes('seo')));
  const categories = (result.updates.skills ?? []).map((s) => s.category);
  assert.ok(categories.includes('marketing'));
  assert.ok(categories.includes('design'));
});
