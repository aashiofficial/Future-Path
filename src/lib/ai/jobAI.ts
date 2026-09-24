/**
 * Job-description AI enrichment.
 *
 * `enrichJobWithAI()` takes the parsed `Job` (jobParser output) plus the raw
 * pasted text and returns AI insight about the job — skill mis-tiering,
 * implicit expectations, process hints. Deterministic match/ATS/recommendation
 * outputs are NEVER recomputed by the AI; the deterministic engine stays the
 * source of truth and the AI layer only annotates.
 */
import type { JobAIInsight } from '../../types/ai';
import type { Job } from '../../types/jobIntel';
import { JOB_INSIGHT_SYSTEM, SCHEMA_IDS } from './prompts.ts';
import { runStructuredPrompt } from './provider.ts';

export interface JobAIEnrichmentResult {
  ok: boolean;
  insight?: JobAIInsight;
  errors: string[];
}

/** Session-scoped memo of successful enrichments, keyed by raw job text. */
const jobInsightMemo = new Map<string, JobAIEnrichmentResult>();

export async function enrichJobWithAI(rawJobText: string, parsed: Job): Promise<JobAIEnrichmentResult> {
  // Client-side memo: re-analyzing the same job text is instant (the backend
  // also caches provider calls for 30 min; this avoids the round-trip too).
  const memoKey = `${SCHEMA_IDS.jobInsight}:${rawJobText}`;
  const memoHit = jobInsightMemo.get(memoKey);
  if (memoHit) return memoHit;

  const response = await runStructuredPrompt({
    spec: {
      schemaId: SCHEMA_IDS.jobInsight,
      system: JOB_INSIGHT_SYSTEM,
      temperature: 0.2,
      maxTokens: 1500,
    },
    userPayload: {
      rawJobText,
      parsed: {
        title: parsed.title,
        company: parsed.company,
        requiredSkills: parsed.requiredSkills,
        preferredSkills: parsed.preferredSkills,
        requiredEducation: parsed.requiredEducation,
        minimumExperience: parsed.minimumExperience,
        responsibilities: parsed.responsibilities,
      },
    },
  });

  if (!response.ok || !response.data) {
    return { ok: false, errors: response.errors };
  }
  const result: JobAIEnrichmentResult = { ok: true, insight: response.data as JobAIInsight, errors: response.errors };
  jobInsightMemo.set(memoKey, result);
  return result;
}
