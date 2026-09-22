/**
 * Schema validation for AI structured outputs.
 *
 * Hand-rolled validators (no runtime deps) that enforce BOTH shape AND the
 * anti-fabrication contract:
 *   - every item must carry source: 'ai' + evidence class + confidence;
 *   - only 'explicit' evidence may claim high confidence;
 *   - weak inferences are downgraded to low confidence;
 *   - malformed items are DROPPED (never repaired into half-truths), and the
 *     drop is reported so the UI can disclose it.
 *
 * `validateResumeAIEnrichment` also repairs the common "JSON wrapped in
 * prose fences" failure mode and coerces booleans/strings where safe.
 */
import type {
  ResumeAIEnrichment,
  JobAIInsight,
  AIResumeTailoringOutput,
  AITailoringChange,
  AIPreservedGap,
  AIValidationResult,
  EvidenceClass,
  AIProvenance,
  AIApplicationCopilotOutput,
  AIApplicationAnswer,
} from '../../types/ai';
import type { TailoredResume } from '../../types/resumeTailoring';

const EVIDENCE_CLASSES: EvidenceClass[] = ['explicit', 'strong_inference', 'weak_inference'];
const CONFIDENCES = ['high', 'medium', 'low'] as const;

/* ----------------------------- primitives ----------------------------- */

function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined;
}

function asStringArray(v: unknown, max = 50): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()).slice(0, max);
}

function asBoolean(v: unknown): boolean | undefined {
  if (typeof v === 'boolean') return v;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return undefined;
}

/** Strip markdown fences / surrounding prose and parse the first JSON object. */
export function extractJSON(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error('No JSON object found in AI response.');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

/* --------------------------- provenance gate --------------------------- */

/**
 * Validate/repair provenance and ENFORCE the anti-fabrication contract:
 *  - unknown/missing evidence class -> item rejected;
 *  - high confidence allowed only for explicit evidence (high is downgraded
 *    to medium for strong inference);
 *  - weak inferences are forced to low confidence.
 */
function validateProvenance(
  raw: Record<string, unknown>,
  errors: string[],
  label: string,
): AIProvenance | null {
  const source = asString(raw.source);
  if (source !== 'ai') {
    errors.push(`${label}: provenance.source must be 'ai' (got ${JSON.stringify(source) ?? 'missing'}); item rejected.`);
    return null;
  }
  const evidence = asString(raw.evidence) as EvidenceClass | undefined;
  if (!evidence || !EVIDENCE_CLASSES.includes(evidence)) {
    errors.push(`${label}: missing/unknown evidence class; item rejected.`);
    return null;
  }
  let confidence: (typeof CONFIDENCES)[number] | undefined = asString(raw.confidence) as (typeof CONFIDENCES)[number];
  if (!confidence || !CONFIDENCES.includes(confidence)) {
    confidence = 'low';
    errors.push(`${label}: missing confidence — defaulted to 'low'.`);
  }
  if (evidence === 'explicit' && confidence === 'high') {
    // allowed
  } else if (evidence === 'explicit') {
    confidence = 'medium'; // explicit but model not confident — keep it honest
  } else if (evidence === 'strong_inference' && confidence === 'high') {
    confidence = 'medium';
    errors.push(`${label}: strong inference downgraded from high to medium confidence.`);
  } else if (evidence === 'weak_inference' && confidence !== 'low') {
    confidence = 'low';
    errors.push(`${label}: weak inference forced to low confidence.`);
  }
  return { source: 'ai', evidence, confidence, evidenceQuote: asString(raw.evidenceQuote) ?? asString(raw.quote) };
}

function buildItem<T>(
  raw: Record<string, unknown>,
  provenance: AIProvenance,
  map: (p: AIProvenance) => T,
): T {
  return map(provenance);
}

/* ------------------------- resume enrichment -------------------------- */

export function validateResumeAIEnrichment(raw: unknown): AIValidationResult<ResumeAIEnrichment> {
  const errors: string[] = [];
  let repaired = false;

  let obj = asRecord(raw);
  if (!obj) {
    // Repair path: provider may wrap JSON in prose/fences.
    try {
      obj = asRecord(extractJSON(String(raw)));
      repaired = true;
    } catch {
      return { ok: false, errors: ['Response is not a JSON object.'], repaired: false };
    }
  }
  if (!obj) {
    return { ok: false, errors: ['Response is not a JSON object.'], repaired };
  }

  const provenanceOf = (label: string, itemRaw: Record<string, unknown>) =>
    validateProvenance(itemRaw, errors, label);

  const skills: ResumeAIEnrichment['skills'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.skills) ? obj.skills : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`skills[${i}]: not an object — dropped.`); continue; }
    const name = asString(rec.name);
    if (!name) { errors.push(`skills[${i}]: missing name — dropped.`); continue; }
    const prov = provenanceOf(`skills[${i}]`, rec);
    if (!prov) continue;
    skills.push(buildItem(rec, prov, (p) => ({
      ...p,
      name,
      category: asString(rec.category) ?? 'tools',
      rationale: asString(rec.rationale),
    })));
  }

  const skillEvidence: ResumeAIEnrichment['skillEvidence'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.skillEvidence) ? obj.skillEvidence : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`skillEvidence[${i}]: not an object — dropped.`); continue; }
    const skill = asString(rec.skill);
    const attachedTo = asString(rec.attachedTo);
    if (!skill || !attachedTo) { errors.push(`skillEvidence[${i}]: missing skill/attachedTo — dropped.`); continue; }
    const evidence = asString(rec.evidence) as EvidenceClass | undefined;
    if (!evidence || !EVIDENCE_CLASSES.includes(evidence)) {
      errors.push(`skillEvidence[${i}]: missing/unknown evidence class — dropped.`);
      continue;
    }
    let confidence: (typeof CONFIDENCES)[number] | undefined = asString(rec.confidence) as (typeof CONFIDENCES)[number];
    if (!confidence || !CONFIDENCES.includes(confidence)) confidence = 'low';
    if (evidence === 'strong_inference' && confidence === 'high') confidence = 'medium';
    if (evidence === 'weak_inference') confidence = 'low';
    skillEvidence.push({
      skill,
      attachedTo,
      relationship: (asString(rec.relationship) as AISkillEvidenceRel) ?? 'mentioned_nearby',
      evidence,
      confidence,
      quote: asString(rec.quote) ?? asString(rec.evidenceQuote),
    });
  }

  const projects: ResumeAIEnrichment['projects'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.projects) ? obj.projects : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`projects[${i}]: not an object — dropped.`); continue; }
    const title = asString(rec.title);
    if (!title) { errors.push(`projects[${i}]: missing title — dropped.`); continue; }
    const prov = provenanceOf(`projects[${i}]`, rec);
    if (!prov) continue;
    projects.push(buildItem(rec, prov, (p) => ({
      ...p,
      title,
      summary: asString(rec.summary) ?? '',
      skills: asStringArray(rec.skills),
      metrics: asString(rec.metrics),
    })));
  }

  const experienceEvidence: ResumeAIEnrichment['experienceEvidence'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.experienceEvidence) ? obj.experienceEvidence : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`experienceEvidence[${i}]: not an object — dropped.`); continue; }
    const attachedTo = asString(rec.attachedTo);
    const bullet = asString(rec.bullet);
    if (!attachedTo || !bullet) { errors.push(`experienceEvidence[${i}]: missing attachedTo/bullet — dropped.`); continue; }
    const prov = provenanceOf(`experienceEvidence[${i}]`, rec);
    if (!prov) continue;
    experienceEvidence.push(buildItem(rec, prov, (p) => ({
      ...p,
      attachedTo,
      bullet,
      skillsReferenced: asStringArray(rec.skillsReferenced),
    })));
  }

  const educationEvidence: ResumeAIEnrichment['educationEvidence'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.educationEvidence) ? obj.educationEvidence : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`educationEvidence[${i}]: not an object — dropped.`); continue; }
    const institution = asString(rec.institution);
    const degree = asString(rec.degree);
    if (!institution || !degree) { errors.push(`educationEvidence[${i}]: missing institution/degree — dropped.`); continue; }
    const prov = provenanceOf(`educationEvidence[${i}]`, rec);
    if (!prov) continue;
    educationEvidence.push(buildItem(rec, prov, (p) => ({
      ...p,
      institution,
      degree,
      graduationYear: asString(rec.graduationYear),
    })));
  }

  const targetRoles: ResumeAIEnrichment['targetRoles'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.targetRoles) ? obj.targetRoles : []).entries()) {
    const rec = asRecord(itemRaw) ?? { role: itemRaw };
    const role = asString(rec.role);
    if (!role) { errors.push(`targetRoles[${i}]: missing role — dropped.`); continue; }
    const prov = provenanceOf(`targetRoles[${i}]`, rec);
    if (!prov) continue;
    targetRoles.push(buildItem(rec, prov, (p) => ({ ...p, role })));
  }

  const achievements: ResumeAIEnrichment['achievements'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.achievements) ? obj.achievements : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`achievements[${i}]: not an object — dropped.`); continue; }
    const achievement = asString(rec.achievement);
    if (!achievement) { errors.push(`achievements[${i}]: missing text — dropped.`); continue; }
    const prov = provenanceOf(`achievements[${i}]`, rec);
    if (!prov) continue;
    achievements.push(buildItem(rec, prov, (p) => ({
      ...p,
      achievement,
      quantified: asBoolean(rec.quantified) ?? false,
    })));
  }

  const inferredStrengths: ResumeAIEnrichment['inferredStrengths'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.inferredStrengths) ? obj.inferredStrengths : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`inferredStrengths[${i}]: not an object — dropped.`); continue; }
    const strength = asString(rec.strength);
    if (!strength) { errors.push(`inferredStrengths[${i}]: missing text — dropped.`); continue; }
    const prov = provenanceOf(`inferredStrengths[${i}]`, rec);
    if (!prov) continue;
    inferredStrengths.push(buildItem(rec, prov, (p) => ({ ...p, strength })));
  }

  const parserCorrections: ResumeAIEnrichment['parserCorrections'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.parserCorrections) ? obj.parserCorrections : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`parserCorrections[${i}]: not an object — dropped.`); continue; }
    const field = asString(rec.field);
    const proposedValue = asString(rec.proposedValue);
    if (!field || proposedValue === undefined) { errors.push(`parserCorrections[${i}]: missing field/proposedValue — dropped.`); continue; }
    const prov = provenanceOf(`parserCorrections[${i}]`, rec);
    if (!prov) continue;
    parserCorrections.push(buildItem(rec, prov, (p) => ({
      ...p,
      field,
      currentValue: asString(rec.currentValue) ?? '',
      proposedValue,
      reason: asString(rec.reason) ?? '',
    })));
  }

  const modelRec = asRecord(obj.model);
  const model: ResumeAIEnrichment['model'] = {
    overallConfidence:
      asString(modelRec?.overallConfidence) === 'high' || asString(modelRec?.overallConfidence) === 'medium'
        ? (asString(modelRec!.overallConfidence) as 'high' | 'medium')
        : 'low',
    notes: asStringArray(modelRec?.notes, 20),
    couldNotDetermine: asStringArray(modelRec?.couldNotDetermine, 20),
  };

  return {
    ok: true,
    data: {
      skills,
      skillEvidence,
      projects,
      experienceEvidence,
      educationEvidence,
      targetRoles,
      achievements,
      inferredStrengths,
      parserCorrections,
      model,
    },
    errors,
    repaired,
  };
}

type AISkillEvidenceRel = 'project_technology' | 'experience_technology' | 'mentioned_nearby';

/* ------------------------ resume tailoring ----------------------------- */

/**
 * Validate a resume_tailoring_v1 response.
 *
 * The anti-fabrication gate here is EVIDENCE-GROUNDING of content: every
 * rewrite must be traceable to existing candidate material (quoted in
 * evidenceQuote) and classified with a valid evidence class. Unsupported
 * requirements must be declared as preservedGaps — the pipeline separately
 * rejects any resume CONTENT that references skills absent from the profile.
 */
export function validateResumeTailoring(
  raw: unknown,
  candidateEvidence: TailoredResume,
): AIValidationResult<AIResumeTailoringOutput> {
  const errors: string[] = [];
  let repaired = false;

  let obj = asRecord(raw);
  if (!obj) {
    try {
      obj = asRecord(extractJSON(String(raw)));
      repaired = true;
    } catch {
      return { ok: false, errors: ['Response is not a JSON object.'], repaired: false };
    }
  }
  if (!obj) {
    return { ok: false, errors: ['Response is not a JSON object.'], repaired };
  }

  /* Evidence corpus used for the grounding gate: every word the candidate
   * actually wrote, lowercased, as one big string per source. */
  const corpus = [
    candidateEvidence.header.fullName,
    candidateEvidence.summary,
    ...candidateEvidence.skills,
    ...candidateEvidence.education.map((e) => `${e.degree} ${e.institution}`),
    ...candidateEvidence.experience.flatMap((e) => [e.role, e.company, ...e.description, ...e.technologies]),
    ...candidateEvidence.projects.flatMap((p) => [p.title, p.summary, ...p.skills]),
    ...candidateEvidence.certifications,
    ...candidateEvidence.achievements,
  ]
    .join(' \n ')
    .toLowerCase();
  // Same tokenization as quote windows: punctuation stripped, single spaces.
  const corpusNormalized = corpus.split(/[^a-z0-9+#.]+/).join(' ');

  const SECTIONS = ['summary', 'skills', 'experience', 'projects', 'education'];
  const TIER_NAMES = ['required', 'preferred', 'experience', 'education'];

  const changes: AITailoringChange[] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.changes) ? obj.changes : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`changes[${i}]: not an object — dropped.`); continue; }

    const section = asString(rec.section);
    if (!section || !SECTIONS.includes(section)) {
      errors.push(`changes[${i}]: invalid section — dropped.`);
      continue;
    }
    const target = asString(rec.target);
    const proposed = asString(rec.proposedContent);
    if (!target || !proposed) {
      errors.push(`changes[${i}]: missing target/proposedContent — dropped.`);
      continue;
    }
    // Education is factual: the AI may never rewrite it.
    if (section === 'education') {
      errors.push(`changes[${i}]: education is factual and never rewritten — dropped.`);
      continue;
    }

    const evidence = asString(rec.evidence) as EvidenceClass | undefined;
    if (!evidence || !EVIDENCE_CLASSES.includes(evidence)) {
      errors.push(`changes[${i}]: missing/unknown evidence class — dropped.`);
      continue;
    }

    /* GROUNDING GATE: the quote must come from the candidate's own corpus.
     * Weak grounding caps confidence at low and forces verification=false
     * downstream. A content rewrite with NO quote at all is dropped. */
    const quote = asString(rec.evidenceQuote) ?? asString(rec.quote);
    if (!quote) {
      errors.push(`changes[${i}]: no evidenceQuote — content change dropped.`);
      continue;
    }    const quoteLower = quote.toLowerCase();
    const grounded = quoteLower.length >= 8 && (
      corpus.includes(quoteLower) ||
      // Allow a short distinctive fragment (>= 4 consecutive words) from the corpus.
      hasGroundedFragment(quoteLower, corpusNormalized)
    );
    if (!grounded) {
      errors.push(`changes[${i}]: evidenceQuote not found in candidate material — dropped.`);
      continue;
    }

    let confidence: (typeof CONFIDENCES)[number] | undefined = asString(rec.confidence) as (typeof CONFIDENCES)[number];
    if (!confidence || !CONFIDENCES.includes(confidence)) {
      confidence = 'low';
      errors.push(`changes[${i}]: missing confidence — defaulted to 'low'.`);
    }
    // Same calibration ladder as the other schemas.
    if (evidence === 'explicit' && confidence === 'high') {
      // allowed
    } else if (evidence === 'explicit') {
      confidence = 'medium';
    } else if (evidence === 'strong_inference' && confidence === 'high') {
      confidence = 'medium';
      errors.push(`changes[${i}]: strong inference downgraded from high to medium confidence.`);
    } else if (evidence === 'weak_inference' && confidence !== 'low') {
      confidence = 'low';
      errors.push(`changes[${i}]: weak inference forced to low confidence.`);
    }

    const change: AITailoringChange = {
      section: section as AITailoringChange['section'],
      target,
      originalContent: asString(rec.originalContent) ?? '',
      proposedContent: proposed,
      reason: asString(rec.reason) ?? 'Alignment with the target role.',
      evidenceSource: asString(rec.evidenceSource) ?? 'existing profile',
      evidence,
      confidence,
      evidenceQuote: quote,
    };
    if (section === 'skills' && Array.isArray(rec.newOrder)) {
      const order = (rec.newOrder as unknown[]).filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
      if (order.length > 0) change.newOrder = order;
    }
    if (section === 'projects' && asString(rec.promoteProject)) {
      change.promoteProject = asString(rec.promoteProject);
    }
    changes.push(change);
  }

  const preservedGaps: AIPreservedGap[] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.preservedGaps) ? obj.preservedGaps : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`preservedGaps[${i}]: not an object — dropped.`); continue; }
    const requirement = asString(rec.requirement);
    const tier = asString(rec.tier);
    if (!requirement) { errors.push(`preservedGaps[${i}]: missing requirement — dropped.`); continue; }
    if (!tier || !TIER_NAMES.includes(tier)) {
      errors.push(`preservedGaps[${i}]: invalid tier — dropped.`); continue;
    }
    preservedGaps.push({
      requirement,
      tier: tier as AIPreservedGap['tier'],
      detail: asString(rec.detail) ?? 'No supporting evidence found in the candidate profile.',
    });
  }

  const modelRec = asRecord(obj.model);
  const model: AIResumeTailoringOutput = {
    ...( {
      overallConfidence:
        asString(modelRec?.overallConfidence) === 'high' || asString(modelRec?.overallConfidence) === 'medium'
          ? (asString(modelRec!.overallConfidence) as 'high' | 'medium')
          : 'low',
      notes: asStringArray(modelRec?.notes, 20),
      couldNotDetermine: asStringArray(modelRec?.couldNotDetermine, 20),
    } as Pick<AIResumeTailoringOutput, 'overallConfidence' | 'notes' | 'couldNotDetermine'>),
    tailoredSummary: asString(obj.tailoredSummary) ?? '',
    changes,
    preservedGaps,
    warnings: asStringArray(obj.warnings, 10),
  };

  const data: AIResumeTailoringOutput = {
    ...model,
    tailoredSummary: asString(obj.tailoredSummary) ?? '',
    changes,
    preservedGaps,
    warnings: asStringArray(obj.warnings, 10),
  };

  return { ok: true, data, errors, repaired };
}

/** True when >= 4 consecutive words of the quote appear in the normalized corpus. */
function hasGroundedFragment(quoteLower: string, corpusNormalized: string): boolean {
  const words = quoteLower.split(/[^a-z0-9+#.]+/).filter((w) => w.length > 1);
  if (words.length < 4) return corpusNormalized.includes(quoteLower.trim());
  // Try windows of 4 consecutive words.
  for (let i = 0; i + 4 <= words.length; i++) {
    const window = words.slice(i, i + 4).join(' ');
    if (corpusNormalized.includes(window)) return true;
  }
  return false;
}

/* ------------------------ application copilot -------------------------- */

/**
 * Validate an application_copilot_v1 response.
 *
 * Anti-fabrication gate: every NON-withheld answer must carry an
 * evidenceQuote found in the candidate corpus (same 4-consecutive-word
 * grounding as resume tailoring). Answers without sufficient evidence must be
 * withheld by the model — a non-withheld answer with no grounded quote is
 * DROPPED, never repaired into a half-truth. Cover letter and recruiter
 * message are free prose (a sentence-level quote gate would produce false
 * negatives); their truthfulness is enforced at the payload level — the model
 * receives only real candidate evidence — plus the profile-level filters in
 * applicationAI.ts, which reject invented metrics and unsupported skill names
 * in the generated text.
 */
export function validateApplicationCopilot(
  raw: unknown,
  candidateCorpus: string,
): AIValidationResult<AIApplicationCopilotOutput> {
  const errors: string[] = [];
  let repaired = false;

  let obj = asRecord(raw);
  if (!obj) {
    try {
      obj = asRecord(extractJSON(String(raw)));
      repaired = true;
    } catch {
      return { ok: false, errors: ['Response is not a JSON object.'], repaired: false };
    }
  }
  if (!obj) {
    return { ok: false, errors: ['Response is not a JSON object.'], repaired };
  }

  const corpusNormalized = candidateCorpus.toLowerCase().split(/[^a-z0-9+#.]+/).join(' ');

  const answers: AIApplicationAnswer[] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.answers) ? obj.answers : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`answers[${i}]: not an object — dropped.`); continue; }
    const question = asString(rec.question);
    if (!question) { errors.push(`answers[${i}]: missing question — dropped.`); continue; }

    const withheld = asBoolean(rec.withheld) ?? false;
    const answer = asString(rec.answer) ?? '';
    const evidenceSources = asStringArray(rec.evidenceSources, 8);

    if (withheld) {
      // Honesty surface — keep as-is, no evidence required.
      answers.push({
        question,
        answer: '',
        evidenceSources,
        evidence: (asString(rec.evidence) as EvidenceClass) ?? 'weak_inference',
        confidence: 'low',
        withheld: true,
        withheldReason:
          asString(rec.withheldReason) ?? 'FuturePath cannot answer this confidently from your current profile.',
      });
      continue;
    }

    if (!answer) {
      errors.push(`answers[${i}] "${question}": non-withheld answer is empty — dropped.`);
      continue;
    }
    const evidence = asString(rec.evidence) as EvidenceClass | undefined;
    if (!evidence || !EVIDENCE_CLASSES.includes(evidence)) {
      errors.push(`answers[${i}] "${question}": missing/unknown evidence class — dropped.`);
      continue;
    }

    /* GROUNDING GATE: a non-withheld answer must quote the candidate's own
     * material, and the quote must exist in the corpus. */
    const quote = asString(rec.evidenceQuote) ?? asString(rec.quote);
    if (!quote) {
      errors.push(`answers[${i}] "${question}": no evidenceQuote — answer dropped.`);
      continue;
    }
    const quoteLower = quote.toLowerCase();
    const grounded =
      quoteLower.length >= 8 &&
      (candidateCorpus.toLowerCase().includes(quoteLower) ||
        hasGroundedFragment(quoteLower, corpusNormalized));
    if (!grounded) {
      errors.push(`answers[${i}] "${question}": evidenceQuote not found in candidate material — dropped.`);
      continue;
    }

    let confidence: (typeof CONFIDENCES)[number] | undefined = asString(rec.confidence) as (typeof CONFIDENCES)[number];
    if (!confidence || !CONFIDENCES.includes(confidence)) {
      confidence = 'low';
      errors.push(`answers[${i}]: missing confidence — defaulted to 'low'.`);
    }
    // Calibration ladder (same as the other schemas).
    if (evidence === 'explicit' && confidence === 'high') {
      // allowed
    } else if (evidence === 'explicit') {
      confidence = 'medium';
    } else if (evidence === 'strong_inference' && confidence === 'high') {
      confidence = 'medium';
      errors.push(`answers[${i}]: strong inference downgraded from high to medium confidence.`);
    } else if (evidence === 'weak_inference' && confidence !== 'low') {
      confidence = 'low';
      errors.push(`answers[${i}]: weak inference forced to low confidence.`);
    }

    answers.push({
      question,
      answer,
      evidenceSources,
      evidence,
      confidence,
      evidenceQuote: quote,
      withheld: false,
    });
  }

  const modelRec = asRecord(obj.model);
  const model: Pick<AIApplicationCopilotOutput, 'overallConfidence' | 'notes' | 'couldNotDetermine'> = {
    overallConfidence:
      asString(modelRec?.overallConfidence) === 'high' || asString(modelRec?.overallConfidence) === 'medium'
        ? (asString(modelRec!.overallConfidence) as 'high' | 'medium')
        : 'low',
    notes: asStringArray(modelRec?.notes, 20),
    couldNotDetermine: asStringArray(modelRec?.couldNotDetermine, 20),
  };

  const data: AIApplicationCopilotOutput = {
    ...model,
    coverLetter: asString(obj.coverLetter) ?? '',
    recruiterMessage: asString(obj.recruiterMessage) ?? '',
    answers,
    warnings: asStringArray(obj.warnings, 10),
  };
  return { ok: true, data, errors, repaired };
}

/* ---------------------------- job insight ----------------------------- */

export function validateJobAIInsight(raw: unknown): AIValidationResult<JobAIInsight> {
  const errors: string[] = [];
  let repaired = false;

  let obj = asRecord(raw);
  if (!obj) {
    try {
      obj = asRecord(extractJSON(String(raw)));
      repaired = true;
    } catch {
      return { ok: false, errors: ['Response is not a JSON object.'], repaired: false };
    }
  }
  if (!obj) {
    return { ok: false, errors: ['Response is not a JSON object.'], repaired };
  }

  const skillInsights: JobAIInsight['skillInsights'] = [];
  for (const [i, itemRaw] of (Array.isArray(obj.skillInsights) ? obj.skillInsights : []).entries()) {
    const rec = asRecord(itemRaw);
    if (!rec) { errors.push(`skillInsights[${i}]: not an object — dropped.`); continue; }
    const skill = asString(rec.skill);
    if (!skill) { errors.push(`skillInsights[${i}]: missing skill — dropped.`); continue; }
    const tierRaw = asString(rec.tier);
    const tier = tierRaw === 'required' || tierRaw === 'preferred' || tierRaw === 'implicit' ? tierRaw : undefined;
    if (!tier) { errors.push(`skillInsights[${i}]: invalid tier — dropped.`); continue; }
    const rationale = asString(rec.rationale);
    if (!rationale) { errors.push(`skillInsights[${i}]: missing rationale — dropped.`); continue; }
    const evidence = asString(rec.evidence) as EvidenceClass | undefined;
    if (!evidence || !EVIDENCE_CLASSES.includes(evidence)) {
      errors.push(`skillInsights[${i}]: missing/unknown evidence class — dropped.`);
      continue;
    }
    let confidence: (typeof CONFIDENCES)[number] | undefined = asString(rec.confidence) as (typeof CONFIDENCES)[number];
    if (!confidence || !CONFIDENCES.includes(confidence)) confidence = 'low';
    if (evidence === 'strong_inference' && confidence === 'high') confidence = 'medium';
    if (evidence === 'weak_inference') confidence = 'low';
    skillInsights.push({ skill, rationale, tier, evidence, confidence });
  }

  const modelRec = asRecord(obj.model);
  const model: JobAIInsight['model'] = {
    overallConfidence:
      asString(modelRec?.overallConfidence) === 'high' || asString(modelRec?.overallConfidence) === 'medium'
        ? (asString(modelRec!.overallConfidence) as 'high' | 'medium')
        : 'low',
    notes: asStringArray(modelRec?.notes, 20),
    couldNotDetermine: asStringArray(modelRec?.couldNotDetermine, 20),
  };

  return {
    ok: true,
    data: {
      skillInsights,
      roleSummary: asString(obj.roleSummary) ?? '',
      implicitExpectations: asStringArray(obj.implicitExpectations, 10),
      processHints: asStringArray(obj.processHints, 10),
      model,
    },
    errors,
    repaired,
  };
}
