/**
 * Tests for the profile diff / merge / apply logic (resume review flow).
 *
 * Runs with Node's built-in test runner:
 *   node --test src/lib/profileDiff.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  diffProfileUpdates,
  applyAcceptedChanges,
  mergeSkills,
  sameSkillIdentity,
} from './profileDiff.ts';
import { computeProfileCompleteness } from './profileCompleteness.ts';
import type { CandidateProfile, CandidateSkill } from '../types/profile.ts';

/* ------------------------------ fixtures ------------------------------ */

const baseSkill: CandidateSkill = {
  name: 'TypeScript',
  category: 'frontend',
  proficiency: 'expert',
  verified: true,
  yearsExperience: 2,
};

const profile: CandidateProfile = {
  id: 'cand_1',
  fullName: 'Alex Chen',
  headline: 'Software Engineer',
  email: 'alex@example.com',
  phone: '+1 (415) 890-3412',
  location: 'San Francisco, CA',
  preferredWorkType: 'Remote',
  github: 'https://github.com/alex',
  linkedin: 'https://linkedin.com/in/alex',
  portfolio: 'https://alex.dev',
  summary: 'Existing summary from the profile.',
  profileCompleteness: 80,
  skills: [
    baseSkill,
    { name: 'Docker / Containerization', category: 'devops', proficiency: 'familiar', verified: false, yearsExperience: 0.5 },
  ],
  experience: [
    {
      id: 'exp_1',
      role: 'Full Stack Engineering Intern',
      company: 'Aether Financial',
      location: 'New York, NY',
      startDate: 'Jun 2025',
      endDate: 'Aug 2025',
      description: ['Built onboarding flows.'],
      technologies: ['React', 'TypeScript'],
    },
  ],
  education: [
    {
      id: 'edu_1',
      degree: 'B.S. in Computer Science',
      institution: 'UC Berkeley',
      graduationYear: 'Class of 2025',
      gpa: '3.86 / 4.0',
      coursework: ['Algorithms'],
    },
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'PromptMatrix',
      role: 'Creator',
      summary: 'Semantic prompt caching proxy.',
      skills: ['TypeScript', 'FastAPI'],
    },
  ],
  targetRoles: ['AI Application Engineer'],
  expectedSalaryRange: '$110,000 - $145,000 USD',
};

/* --------------------------- skill identity --------------------------- */

test('sameSkillIdentity matches across separators and casing', () => {
  assert.equal(sameSkillIdentity('TypeScript', 'typescript'), true);
  assert.equal(sameSkillIdentity('Node.js / Express', 'Node.js Express'), true);
  assert.equal(sameSkillIdentity('Docker / Containerization', 'Docker'), true);
  assert.equal(sameSkillIdentity('React / Next.js', 'Ruby on Rails'), false);
});

/* ------------------------------ mergeSkills --------------------------- */

test('mergeSkills preserves existing skill metadata exactly', () => {
  const parsed: CandidateSkill[] = [
    { name: 'TypeScript', category: 'backend', proficiency: 'familiar', verified: false, yearsExperience: 0 },
  ];
  const merged = mergeSkills(profile.skills, parsed);
  const ts = merged.find((s) => s.name === 'TypeScript')!;
  assert.equal(ts.verified, true);
  assert.equal(ts.proficiency, 'expert');
  assert.equal(ts.yearsExperience, 2);
  assert.equal(ts.category, 'frontend');
  assert.equal(merged.length, profile.skills.length); // nothing added, nothing removed
});

test('mergeSkills adds new skills with conservative defaults', () => {
  const parsed: CandidateSkill[] = [
    { name: 'Rust', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 5 },
  ];
  const merged = mergeSkills(profile.skills, parsed);
  const rust = merged.find((s) => s.name === 'Rust')!;
  assert.ok(rust);
  assert.equal(rust.verified, false);
  assert.equal(rust.proficiency, 'familiar');
  assert.equal(rust.yearsExperience, 0);
});

test('mergeSkills keeps existing skills absent from the parsed resume', () => {
  const parsed: CandidateSkill[] = [{ name: 'Rust', category: 'backend', proficiency: 'familiar', verified: false, yearsExperience: 0 }];
  const merged = mergeSkills(profile.skills, parsed);
  assert.ok(merged.some((s) => s.name === 'TypeScript'));
  assert.ok(merged.some((s) => s.name === 'Docker / Containerization'));
  assert.equal(merged.length, profile.skills.length + 1);
});

/* --------------------------- diffProfileUpdates ----------------------- */

test('diff produces no changes for an empty parse result (no deletions)', () => {
  const changes = diffProfileUpdates(profile, {});
  assert.deepEqual(changes, []);
});

test('diff treats empty proposed arrays and blank strings as no-change', () => {
  const changes = diffProfileUpdates(profile, {
    skills: [],
    experience: [],
    education: [],
    projects: [],
    targetRoles: [],
    email: '',
    phone: '',
    summary: '',
  });
  assert.deepEqual(changes, []);
});

test('diff ignores proposed values identical to current values', () => {
  const changes = diffProfileUpdates(profile, {
    email: profile.email,
    location: profile.location,
    fullName: profile.fullName,
    skills: [{ ...profile.skills[0] }],
  });
  assert.deepEqual(changes, []);
});

test('diff produces a scalar update with current and proposed values', () => {
  const changes = diffProfileUpdates(profile, { email: 'alex.chen@newmail.com' });
  assert.equal(changes.length, 1);
  assert.equal(changes[0].path, 'email');
  assert.equal(changes[0].currentValue, profile.email);
  assert.equal(changes[0].proposedValue, 'alex.chen@newmail.com');
  assert.equal(changes[0].source, 'resume');
  assert.equal(changes[0].confidence, 'high');
});

test('diff emits one array-add per new skill, none for existing skills', () => {
  const changes = diffProfileUpdates(profile, {
    skills: [
      { ...profile.skills[0] }, // existing -> ignored
      { name: 'LangChain', category: 'ai_ml', proficiency: 'familiar', verified: false, yearsExperience: 0 },
    ],
  });
  assert.equal(changes.length, 1);
  assert.equal(changes[0].changeType, 'array-add');
  assert.equal((changes[0].proposedValue as CandidateSkill).name, 'LangChain');
});

test('diff proposes whole experience entries as array-adds and never replaces existing ones', () => {
  const newEntry = {
    id: 'exp_new',
    role: 'Backend Engineer',
    company: 'New Corp',
    location: 'Remote',
    startDate: '2024',
    endDate: 'Present',
    description: ['Shipped services.'],
    technologies: ['Go'],
  };
  const changes = diffProfileUpdates(profile, { experience: [profile.experience[0], newEntry as any] });
  assert.equal(changes.length, 1);
  assert.equal(changes[0].path, 'experience');
  assert.equal((changes[0].proposedValue as any).company, 'New Corp');
  // Applying must append, not replace:
  const applied = applyAcceptedChanges(profile, changes);
  assert.equal(applied.experience.length, profile.experience.length + 1);
  assert.deepEqual(applied.experience[0], profile.experience[0]);
});

test('diff for education and projects appends and never deletes', () => {
  const changes = diffProfileUpdates(profile, {
    education: [{ id: 'edu_new', degree: 'M.S.', institution: 'MIT', graduationYear: '2027', coursework: [] }],
    projects: [{ id: 'proj_new', title: 'NewProj', role: 'Creator', summary: 'A thing.', skills: ['Go'] }],
  });
  assert.equal(changes.length, 2);
  const applied = applyAcceptedChanges(profile, changes);
  assert.equal(applied.education.length, 2);
  assert.equal(applied.projects.length, 2);
  assert.deepEqual(applied.education[0], profile.education[0]);
  assert.deepEqual(applied.projects[0], profile.projects[0]);
});

test('diff for targetRoles unions new roles without dropping existing ones', () => {
  const changes = diffProfileUpdates(profile, { targetRoles: ['Platform Engineer'] });
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0].proposedValue, ['AI Application Engineer', 'Platform Engineer']);
  const applied = applyAcceptedChanges(profile, changes);
  assert.deepEqual(applied.targetRoles, ['AI Application Engineer', 'Platform Engineer']);
});

test('diff reports no change when parsed targetRoles are a subset of existing ones', () => {
  const changes = diffProfileUpdates(profile, { targetRoles: ['AI Application Engineer'] });
  assert.deepEqual(changes, []);
});

/* ------------------------- applyAcceptedChanges ----------------------- */

test('applyAcceptedChanges applies only the accepted scalar change', () => {
  const all = diffProfileUpdates(profile, { email: 'new@example.com', phone: '+1 555 111 2222' });
  assert.equal(all.length, 2);
  const applied = applyAcceptedChanges(profile, [all[0]]);
  assert.equal(applied.email, 'new@example.com');
  assert.equal(applied.phone, profile.phone); // rejected one stays unchanged
});

test('applyAcceptedChanges skill add gets conservative defaults and idempotency', () => {
  const changes = diffProfileUpdates(profile, {
    skills: [{ name: 'Rust', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 9 }],
  });
  const applied = applyAcceptedChanges(profile, changes);
  const rust = applied.skills.find((s) => s.name === 'Rust')!;
  assert.equal(rust.verified, false);
  assert.equal(rust.proficiency, 'familiar');
  assert.equal(rust.yearsExperience, 0);
  // Applying the same change twice must not duplicate:
  const reapplied = applyAcceptedChanges(applied, changes);
  assert.equal(reapplied.skills.filter((s) => s.name === 'Rust').length, 1);
});

test('applyAcceptedChanges does not mutate the input profile', () => {
  const snapshot = JSON.parse(JSON.stringify(profile));
  const changes = diffProfileUpdates(profile, {
    email: 'changed@example.com',
    skills: [{ name: 'Go', category: 'backend', proficiency: 'familiar', verified: false, yearsExperience: 0 }],
  });
  applyAcceptedChanges(profile, changes);
  assert.deepEqual(profile, snapshot);
});

test('full review lifecycle: parse -> profile unchanged -> accept all -> profile changed', () => {
  const before = { ...profile };
  const updates = {
    email: 'alex.new@example.com',
    summary: 'Brand new parsed summary from the resume.',
    skills: [
      { name: 'TypeScript', category: 'frontend', proficiency: 'familiar', verified: false, yearsExperience: 0 },
      { name: 'PyTorch', category: 'ai_ml', proficiency: 'familiar', verified: false, yearsExperience: 0 },
    ],
  };
  const changes = diffProfileUpdates(before, updates as any);

  // Nothing applied yet: profile must be untouched.
  assert.deepEqual(before, profile);
  assert.equal(before.email, 'alex@example.com');

  // Accept all:
  const accepted = applyAcceptedChanges(before, changes);
  assert.equal(accepted.email, 'alex.new@example.com');
  assert.equal(accepted.summary, updates.summary);
  // Existing skill metadata preserved:
  const ts = accepted.skills.find((s) => s.name === 'TypeScript')!;
  assert.equal(ts.verified, true);
  assert.equal(ts.proficiency, 'expert');
  // New skill added conservatively:
  const pt = accepted.skills.find((s) => s.name === 'PyTorch')!;
  assert.equal(pt.verified, false);
  assert.equal(pt.proficiency, 'familiar');
  assert.equal(pt.yearsExperience, 0);
  // Docker survived even though the parse omitted it:
  assert.ok(accepted.skills.some((s) => s.name === 'Docker / Containerization'));
});

/* ------------------------- derived completeness ----------------------- */

test('computeProfileCompleteness reacts to accepted changes and is bounded', () => {
  const sparse: CandidateProfile = {
    ...profile,
    fullName: '',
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
    resumeFileName: undefined,
  };
  const low = computeProfileCompleteness(sparse);
  const high = computeProfileCompleteness(profile);
  assert.ok(low < high);
  assert.ok(low >= 0 && low <= 100);
  assert.ok(high >= 0 && high <= 100);
});
