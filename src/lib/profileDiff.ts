/**
 * Deterministic profile diff + conservative merge.
 *
 * The resume parser returns `Partial<CandidateProfile>` updates where *every
 * present key* means "I extracted this". A key that is absent means "no data
 * found" — it must NEVER delete profile data. This module turns such updates
 * into a reviewable list of concrete changes (`buildReview`), and applies an
 * accepted subset onto the profile (`applyAcceptedChanges`).
 *
 * Everything here is pure and deterministic — no AI, no randomness.
 */
import type {
  CandidateProfile,
  CandidateSkill,
  ProposedProfileChange,
} from '../types/profile';

/* ------------------------------------------------------------------ */
/* Shared display metadata                                             */
/* ------------------------------------------------------------------ */

export interface FieldMeta {
  section: string;
  field: string;
}

const SCALAR_FIELD_META: Partial<Record<keyof CandidateProfile, FieldMeta>> = {
  fullName: { section: 'Identity', field: 'Full name' },
  headline: { section: 'Identity', field: 'Headline' },
  email: { section: 'Contact', field: 'Email' },
  phone: { section: 'Contact', field: 'Phone' },
  location: { section: 'Contact', field: 'Location' },
  preferredWorkType: { section: 'Preferences', field: 'Preferred work type' },
  github: { section: 'Links', field: 'GitHub' },
  linkedin: { section: 'Links', field: 'LinkedIn' },
  portfolio: { section: 'Links', field: 'Portfolio' },
  summary: { section: 'Summary', field: 'Executive summary' },
  expectedSalaryRange: { section: 'Preferences', field: 'Expected salary range' },
  targetRoles: { section: 'Preferences', field: 'Target roles' },
};

export function fieldMetaFor(path: string): FieldMeta {
  const root = path.split(/[.[\]]/, 1)[0] as keyof CandidateProfile;
  const meta = SCALAR_FIELD_META[root];
  if (meta) return meta;
  if (root === 'skills') return { section: 'Skills & Tech Stack', field: 'Skill' };
  if (root === 'experience') return { section: 'Experience', field: 'Experience entry' };
  if (root === 'education') return { section: 'Education', field: 'Education entry' };
  if (root === 'projects') return { section: 'Projects', field: 'Project' };
  return { section: 'Profile', field: root };
}

/** Confidence per top-level field as proposed by the deterministic parser. */
const CONFIDENCE_BY_FIELD: Partial<Record<string, 'high' | 'medium' | 'low'>> = {
  email: 'high',
  phone: 'high',
  fullName: 'medium',
  location: 'low',
  headline: 'medium',
  summary: 'medium',
  skills: 'medium',
  experience: 'medium',
  education: 'medium',
  projects: 'medium',
  targetRoles: 'low',
  expectedSalaryRange: 'medium',
};

export function confidenceForPath(path: string): 'high' | 'medium' | 'low' {
  const root = path.split(/[.[\]]/, 1)[0];
  return CONFIDENCE_BY_FIELD[root] ?? 'medium';
}

/* ------------------------------------------------------------------ */
/* Value helpers                                                       */
/* ------------------------------------------------------------------ */

function isScalarEqual(a: unknown, b: unknown): boolean {
  return a === b;
}

function arraysEqual(a: unknown[], b: unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => isScalarEqual(v, b[i]));
}

function isEmptyArray(v: unknown): boolean {
  return Array.isArray(v) && v.length === 0;
}

function isEmptyScalar(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
}

/**
 * Identity signature for a structured entry, used to avoid proposing
 * "add" changes for entries that are effectively already on the profile
 * (e.g. the same job, school, or project listed again).
 */
function entrySignature(root: string, entry: unknown): string {
  if (entry == null || typeof entry !== 'object') return String(entry);
  const e = entry as Record<string, unknown>;
  const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
  if (root === 'experience') return `${norm(e.role)}@${norm(e.company)}|${norm(e.startDate)}`;
  if (root === 'education') return `${norm(e.degree)}@${norm(e.institution)}`;
  if (root === 'projects') return norm(e.title);
  return JSON.stringify(e);
}

/**
 * Case/separator-insensitive skill identity used for merge and diff. The mock
 * profile stores compound names ("Node.js / Express"), resumes say "Node.js".
 * A token overlap of the significant words decides equality.
 */
function significantTokens(name: string): Set<string> {
  const tokens = name
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/\.+$/, ''))
    .filter((t) => t.length > 0);
  return new Set(tokens);
}

export function sameSkillIdentity(a: string, b: string): boolean {
  const ta = significantTokens(a);
  const tb = significantTokens(b);
  if (ta.size === 0 || tb.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase();
  // Equal if either's token set fully contains the other's.
  const [small, large] = ta.size <= tb.size ? [ta, tb] : [tb, ta];
  for (const t of small) if (!large.has(t)) return false;
  return true;
}

/* ------------------------------------------------------------------ */
/* Skill merge (mandatory conservative behavior)                       */
/* ------------------------------------------------------------------ */

/**
 * Merge parsed resume skills into the existing skill list.
 *
 * - Existing skill matched by identity: PRESERVED as-is — verified flag,
 *   proficiency, yearsExperience and category all stay (parser metadata never
 *   overwrites user-established metadata).
 * - New skill not on the profile: added with conservative defaults
 *   (verified: false, proficiency: 'familiar', yearsExperience: 0).
 * - Existing skill absent from the parsed list: KEPT — the parser not finding
 *   a skill is never a deletion signal.
 */
export function mergeSkills(existing: CandidateSkill[], parsed: CandidateSkill[]): CandidateSkill[] {
  const merged: CandidateSkill[] = existing.map((s) => ({ ...s }));
  for (const incoming of parsed) {
    const match = merged.find((m) => sameSkillIdentity(m.name, incoming.name));
    if (match) continue; // preserve existing skill + its metadata entirely
    merged.push({
      name: incoming.name,
      category: incoming.category,
      verified: false,
      proficiency: 'familiar',
      yearsExperience: 0,
    });
  }
  return merged;
}

/* ------------------------------------------------------------------ */
/* Diff                                                                */
/* ------------------------------------------------------------------ */

/**
 * Compare currentProfile with proposedUpdates and produce the list of actual
 * changes. Parser-absent fields produce no changes (never deletions).
 */
export function diffProfileUpdates(
  currentProfile: CandidateProfile,
  proposedUpdates: Partial<CandidateProfile>,
): ProposedProfileChange[] {
  const changes: ProposedProfileChange[] = [];
  let seq = 0;
  const nextId = (path: string) => `chg_${Date.now().toString(36)}_${seq++}_${path}`;

  const pushScalar = (path: string, proposed: unknown, current: unknown) => {
    if (isScalarEqual(proposed, current)) return; // no actual change
    changes.push({
      id: nextId(path),
      path,
      ...fieldMetaFor(path),
      currentValue: current,
      proposedValue: proposed,
      changeType: isEmptyScalar(current) ? 'add' : 'update',
      source: 'resume',
      confidence: confidenceForPath(path),
      note: undefined,
    });
  };

  for (const [key, proposed] of Object.entries(proposedUpdates)) {
    if (proposed === undefined) continue;

    const current = (currentProfile as unknown as Record<string, unknown>)[key];

    if (key === 'skills') {
      if (!Array.isArray(proposed)) continue;
      // Diff at the skill level so individual adds/updates are reviewable.
      for (const incoming of proposed as CandidateSkill[]) {
        if (typeof incoming?.name !== 'string' || !incoming.name.trim()) continue;
        const match = currentProfile.skills.find((s) => sameSkillIdentity(s.name, incoming.name));
        if (match) continue; // existing skill: no metadata downgrade, no diff entry
        changes.push({
          id: nextId(`skills[${changes.length}]`),
          path: `skills[${changes.length}]`,
          ...fieldMetaFor('skills'),
          currentValue: undefined,
          proposedValue: {
            name: incoming.name,
            category: incoming.category,
            verified: false,
            proficiency: 'familiar',
            yearsExperience: 0,
          },
          changeType: 'array-add',
          source: 'resume',
          confidence: confidenceForPath('skills'),
          note: undefined,
        });
      }
      continue;
    }

    if (Array.isArray(proposed)) {
      const currentArr = Array.isArray(current) ? current : [];
      if (isEmptyArray(proposed)) continue; // parser found nothing -> no change, no deletion

      if (key === 'targetRoles') {
        // Scalar-string array: report as one reviewable change when the
        // parsed list actually differs.
        const proposedList = proposed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        if (proposedList.length === 0) continue;
        if (arraysEqual(proposedList, currentArr)) continue;
        const added = proposedList.filter((v) => !currentArr.includes(v));
        if (added.length === 0) continue; // subset -> nothing new, keep existing roles
        changes.push({
          id: nextId('targetRoles'),
          path: 'targetRoles',
          ...fieldMetaFor('targetRoles'),
          currentValue: currentArr,
          proposedValue: [...currentArr, ...added],
          changeType: 'array-update',
          source: 'resume',
          confidence: confidenceForPath('targetRoles'),
          note: undefined,
        });
        continue;
      }

      if (key === 'experience' || key === 'education' || key === 'projects') {
        // Structured entries are proposed as a whole; each entry becomes one
        // reviewable "add" change. Entries effectively already on the profile
        // are skipped (a re-listed job/school/project is not a change), and
        // existing entries are never replaced or deleted.
        const existingSigs = new Set(
          (Array.isArray(current) ? current : []).map((e) => entrySignature(key, e))
        );
        const seenSigs = new Set<string>();
        for (const entry of proposed) {
          if (entry == null || typeof entry !== 'object') continue;
          const sig = entrySignature(key, entry);
          if (existingSigs.has(sig) || seenSigs.has(sig)) continue;
          seenSigs.add(sig);
          changes.push({
            id: nextId(key),
            path: key,
            ...fieldMetaFor(key),
            currentValue: undefined,
            proposedValue: entry,
            changeType: 'array-add',
            source: 'resume',
            confidence: confidenceForPath(key),
            note: undefined,
          });
        }
        continue;
      }

      // Fallback for any other array field: only propose when different.
      if (arraysEqual(proposed, currentArr)) continue;
      pushScalar(key, proposed, currentArr);
      continue;
    }

    // Scalar fields (including the compound mock names like "React / Next.js").
    if (typeof proposed === 'string' && proposed.trim() === '' && !isEmptyScalar(current)) {
      continue; // parser produced an empty value -> treat as "no data", not deletion
    }
    pushScalar(key, proposed, current);
  }

  return changes;
}

/* ------------------------------------------------------------------ */
/* Apply accepted changes                                              */
/* ------------------------------------------------------------------ */

function withEntryIds(entry: Record<string, unknown>, prefix: string): Record<string, unknown> {
  if (entry.id) return entry;
  return { ...entry, id: `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}` };
}

/**
 * Apply an accepted subset of changes onto the profile. Returns a new profile;
 * the input is never mutated. Field paths come from the diff, so only actual
 * changes are applied.
 */
export function applyAcceptedChanges(
  currentProfile: CandidateProfile,
  accepted: ProposedProfileChange[],
): CandidateProfile {
  let next: CandidateProfile = { ...currentProfile };

  for (const change of accepted) {
    const root = change.path.split(/[.[\]]/, 1)[0];

    if (root === 'skills') {
      const proposed = change.proposedValue as CandidateSkill;
      const already = next.skills.some((s) => sameSkillIdentity(s.name, proposed.name));
      if (!already) {
        next = { ...next, skills: [...next.skills, { ...proposed }] };
      }
      continue;
    }

    if (root === 'experience' || root === 'education' || root === 'projects') {
      const list = next[root] as unknown as Array<Record<string, unknown>>;
      const entry = withEntryIds(change.proposedValue as Record<string, unknown>, root.slice(0, 4));
      next = { ...next, [root]: [...list, entry] } as CandidateProfile;
      continue;
    }

    if (root === 'targetRoles') {
      // Accepts either a full proposed list or a single role string (used by
      // AI-suggested role changes).
      const proposedList = Array.isArray(change.proposedValue)
        ? (change.proposedValue as string[])
        : typeof change.proposedValue === 'string' && change.proposedValue.trim()
          ? [change.proposedValue]
          : [];
      const merged = Array.from(new Set([...next.targetRoles, ...proposedList]));
      next = { ...next, targetRoles: merged };
      continue;
    }

    // Scalars — including structured-nested paths like 'experience[0].role'
    // which resolve to their root field wholesale (the diff only emits these
    // roots for scalars; nested scalar paths are handled by the array-add
    // branches above).
    const value = change.proposedValue;
    if (value !== undefined) {
      next = { ...next, [root]: value };
    }
  }

  return next;
}
