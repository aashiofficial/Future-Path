/**
 * AI provider abstraction.
 *
 * Single entry point for all LLM calls. UI components never call a provider
 * directly — they call `enrichResumeWithAI()` / `enrichJobWithAI()`, which
 * call `runStructuredPrompt()`.
 *
 * Security: the browser never holds a private API key. `VITE_AI_PROVIDER`
 * selects the transport:
 *   - 'backend'  → POST {VITE_AI_BACKEND_URL}/api/ai/complete (default; the
 *                  FastAPI backend is the secure boundary holding the key)
 *   - 'mock'     → deterministic mock provider for tests/dev without a key
 *   - 'browser'  → BYO-key browser call (only ever with a user-provided key,
 *                  e.g. a bring-your-own-key setting; never a platform key)
 *
 * Structured output only: every call declares a schema id and the response is
 * validated before it leaves this module.
 */
import type { AIValidationResult } from '../../types/ai';
import { validateResumeAIEnrichment, validateJobAIInsight, validateResumeTailoring, validateApplicationCopilot } from './schemas.ts';
import type { TailoredResume } from '../../types/resumeTailoring';

export type AIProviderKind = 'backend' | 'mock' | 'browser';

export interface AISystemPromptSpec {
  /** Stable schema id the response must conform to. */
  schemaId: 'resume_enrichment_v1' | 'job_insight_v1' | 'resume_tailoring_v1' | 'application_copilot_v1';
  /** Full system instructions (anti-fabrication rules etc.). */
  system: string;
  /** Maximum tokens hint for the provider. */
  maxTokens?: number;
  /** Sampling temperature. Enrichment should be low (0–0.3). */
  temperature?: number;
}

export interface StructuredAIRequest {
  spec: AISystemPromptSpec;
  /** User-space payload; serialized by the caller into the prompt. */
  userPayload: Record<string, unknown>;
  /**
   * Schema-specific validation context. For resume_tailoring_v1 this is the
   * candidate's factual base resume — the corpus every content change must be
   * grounded in. For application_copilot_v1 it is the flat candidate text
   * corpus every answer quote must be found in. Other schemas ignore it.
   */
  validationContext?: TailoredResume | string;
}

export type AIStructuredResponse =
  | { schemaId: 'resume_enrichment_v1'; data: unknown }
  | { schemaId: 'job_insight_v1'; data: unknown };

export interface AIRuntimeConfig {
  kind: AIProviderKind;
  backendUrl: string;
  /** Only used for kind === 'browser'; user-supplied, never a platform key. */
  userKey?: string;
  /** Model name hint passed through to the backend. */
  model?: string;
}

export function getAIRuntimeConfig(): AIRuntimeConfig {
  const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env ?? {};
  const kindRaw = (env.VITE_AI_PROVIDER ?? 'backend').toLowerCase();
  const kind: AIProviderKind =
    kindRaw === 'mock' ? 'mock' : kindRaw === 'browser' ? 'browser' : 'backend';
  const base: AIRuntimeConfig = {
    kind,
    backendUrl: env.VITE_AI_BACKEND_URL ?? '',
    userKey: env.VITE_AI_USER_KEY,
    model: env.VITE_AI_MODEL,
  };
  // Test/dev override wins over env (never shipped from UI code).
  return configOverride ? { ...base, ...configOverride } : base;
}

let configOverride: Partial<AIRuntimeConfig> | null = null;

/** Override the runtime config (tests / dev tooling only). Pass null to reset. */
export function setAIRuntimeConfigOverride(override: Partial<AIRuntimeConfig> | null): void {
  configOverride = override;
}

/**
 * Whether an enrichment pass can actually run right now. When false, callers
 * should skip AI silently and surface a small note — the deterministic flow
 * is always the fallback and never blocks.
 */
export function isAIEnrichmentAvailable(config: AIRuntimeConfig = getAIRuntimeConfig()): boolean {
  switch (config.kind) {
    case 'mock':
      return mockResponder !== null;
    case 'browser':
      return Boolean(config.userKey);
    case 'backend':
    default:
      // An explicit VITE_AI_BACKEND_URL, or a browser context where the
      // same-origin /api proxy is the default boundary.
      return Boolean(config.backendUrl) || typeof window !== 'undefined';
  }
}

/* ------------------------------------------------------------------ */
/* Provider health (spec §4)                                           */
/* ------------------------------------------------------------------ */

/** Safe availability snapshot from the backend — never contains secrets. */
export interface AIHealthStatus {
  configured: boolean;
  provider: string;
  model: string | null;
  reason: string | null;
}

interface AIHealthCache {
  status: AIHealthStatus | null;
  fetchedAt: number;
}

let healthCache: AIHealthCache = { status: null, fetchedAt: 0 };
const HEALTH_TTL_MS = 60_000;

/**
 * Ask the backend whether a real provider is configured. Same-origin by
 * default (the Vite dev proxy already routes /api to the backend), so no
 * extra URL needs to be configured. Falls back to the static env-derived
 * availability when the backend cannot be reached — the UI then shows the
 * honest "unavailable" state.
 */
export async function fetchAIHealth(forceRefresh = false): Promise<AIHealthStatus> {
  if (
    !forceRefresh &&
    healthCache.status &&
    Date.now() - healthCache.fetchedAt < HEALTH_TTL_MS
  ) {
    return healthCache.status;
  }
  const config = getAIRuntimeConfig();
  const base = config.backendUrl ? config.backendUrl.replace(/\/$/, '') : ''; // '' = same-origin
  try {
    const res = await fetch(`${base}/api/ai/health`);
    if (!res.ok) throw new Error(`health ${res.status}`);
    const status = (await res.json()) as AIHealthStatus;
    healthCache = { status, fetchedAt: Date.now() };
    return status;
  } catch {
    const status: AIHealthStatus = {
      configured: false,
      provider: config.kind,
      model: null,
      reason: 'AI health endpoint unreachable',
    };
    healthCache = { status, fetchedAt: Date.now() };
    return status;
  }
}

/* ------------------------------------------------------------------ */
/* Observability + cost control (spec §9, §11)                         */
/* ------------------------------------------------------------------ */

/** Minimal, secret-free diagnostics for enrichment calls. */
export interface AICallDiagnostics {
  ok: boolean;
  latencyMs: number;
  payloadChars: number;
  error?: string;
  repaired?: boolean;
  validationErrors?: string[];
}

/** Defensive fallback so the tailoring validator always has a corpus. */
function emptyTailoredResume(): TailoredResume {
  return {
    header: { fullName: '', email: '', phone: '', location: '', links: {} },
    summary: '',
    education: [],
    skills: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
  };
}

/** Register a listener for enrichment diagnostics (dev overlay / tests). */
type DiagnosticsListener = (d: AICallDiagnostics) => void;
const diagnosticsListeners = new Set<DiagnosticsListener>();

export function onAIDiagnostics(listener: DiagnosticsListener): () => void {
  diagnosticsListeners.add(listener);
  return () => diagnosticsListeners.delete(listener);
}

function reportDiagnostics(d: AICallDiagnostics): void {
  // Single concise line — no prompt text, no keys, no resume content.
  if (d.ok) {
    console.info(
      `[AI] ok ${d.latencyMs}ms payload=${d.payloadChars}c repaired=${d.repaired ? 'yes' : 'no'}`
    );
  } else {
    console.warn(`[AI] failed ${d.latencyMs}ms payload=${d.payloadChars}c — ${d.error ?? 'unknown'}`);
  }
  for (const listener of diagnosticsListeners) {
    try {
      listener(d);
    } catch {
      /* listeners must never break enrichment */
    }
  }
}

/** Defensive input-size boundary before any network/provider work. */
export const MAX_USER_PAYLOAD_CHARS = 120_000;

function validatePayloadSize(userPayload: Record<string, unknown>): void {
  const size = JSON.stringify(userPayload).length;
  if (size > MAX_USER_PAYLOAD_CHARS) {
    throw new Error(`AI request payload too large (${size} chars, limit ${MAX_USER_PAYLOAD_CHARS}).`);
  }
}

/* ------------------------------------------------------------------ */
/* Mock provider (deterministic; used by tests and no-key dev)        */
/* ------------------------------------------------------------------ */

export type MockResponder = (req: StructuredAIRequest) => unknown;

let mockResponder: MockResponder | null = null;

/** Install a deterministic mock responder (tests / offline dev). */
export function setMockAIResponder(responder: MockResponder | null): void {
  mockResponder = responder;
}

/* ------------------------------------------------------------------ */
/* Transport                                                          */
/* ------------------------------------------------------------------ */

async function callBackend(req: StructuredAIRequest, config: AIRuntimeConfig): Promise<unknown> {
  // Empty backendUrl = same-origin (the Vite dev proxy routes /api to the
  // backend; in production the app and API share a origin or a reverse proxy).
  const base = config.backendUrl ? config.backendUrl.replace(/\/$/, '') : '';
  const res = await fetch(`${base}/api/ai/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schemaId: req.spec.schemaId,
      system: req.spec.system,
      userPayload: req.userPayload,
      maxTokens: req.spec.maxTokens,
      temperature: req.spec.temperature,
      model: config.model,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`AI backend error ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  return json.data;
}

async function callBrowserProvider(req: StructuredAIRequest, config: AIRuntimeConfig): Promise<unknown> {
  if (!config.userKey) {
    throw new Error('No user-provided AI key configured (VITE_AI_USER_KEY).');
  }
  // Generic OpenAI-compatible chat-completions call. The key is the user's own
  // — the platform never ships one.
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.userKey}`,
    },
    body: JSON.stringify({
      model: config.model ?? 'gpt-4o-mini',
      temperature: req.spec.temperature ?? 0.2,
      max_tokens: req.spec.maxTokens ?? 2000,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: req.spec.system },
        { role: 'user', content: JSON.stringify(req.userPayload) },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`AI provider error ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('AI provider returned no content.');
  return JSON.parse(content);
}

function callMock(req: StructuredAIRequest): unknown {
  if (!mockResponder) {
    throw new Error('AI provider is set to "mock" but no mock responder is installed.');
  }
  return mockResponder(req);
}

/* ------------------------------------------------------------------ */
/* Public entry: run a structured prompt, validate the result         */
/* ------------------------------------------------------------------ */

/**
 * Run a structured prompt through the configured provider and validate the
 * response against the declared schema. Never returns unvalidated data.
 */
export async function runStructuredPrompt(req: StructuredAIRequest): Promise<AIValidationResult<unknown>> {
  const config = getAIRuntimeConfig();
  const startedAt = Date.now();
  const payloadChars = JSON.stringify(req.userPayload).length;

  // Cost-control boundary: reject oversized prompts before any network work.
  try {
    validatePayloadSize(req.userPayload);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    reportDiagnostics({ ok: false, latencyMs: 0, payloadChars, error });
    return { ok: false, errors: [error], repaired: false };
  }

  let raw: unknown;
  try {
    switch (config.kind) {
      case 'mock':
        raw = callMock(req);
        break;
      case 'browser':
        raw = await callBrowserProvider(req, config);
        break;
      case 'backend':
      default:
        raw = await callBackend(req, config);
        break;
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    reportDiagnostics({ ok: false, latencyMs: Date.now() - startedAt, payloadChars, error });
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : String(err)],
      repaired: false,
    };
  }

  if (req.spec.schemaId === 'resume_enrichment_v1') {
    const result = validateResumeAIEnrichment(raw);
    reportDiagnostics({
      ok: result.ok,
      latencyMs: Date.now() - startedAt,
      payloadChars,
      repaired: result.repaired,
      validationErrors: result.ok ? undefined : result.errors.slice(0, 3),
    });
    return { ok: result.ok, data: result.data, errors: result.errors, repaired: result.repaired };
  }
  if (req.spec.schemaId === 'resume_tailoring_v1') {
    const ctx =
      req.validationContext && typeof req.validationContext === 'object'
        ? (req.validationContext as TailoredResume)
        : emptyTailoredResume();
    const result = validateResumeTailoring(raw, ctx);
    reportDiagnostics({
      ok: result.ok,
      latencyMs: Date.now() - startedAt,
      payloadChars,
      repaired: result.repaired,
      validationErrors: result.ok ? undefined : result.errors.slice(0, 3),
    });
    return { ok: result.ok, data: result.data, errors: result.errors, repaired: result.repaired };
  }
  if (req.spec.schemaId === 'application_copilot_v1') {
    const corpus = typeof req.validationContext === 'string' ? req.validationContext : '';
    const result = validateApplicationCopilot(raw, corpus);
    reportDiagnostics({
      ok: result.ok,
      latencyMs: Date.now() - startedAt,
      payloadChars,
      repaired: result.repaired,
      validationErrors: result.ok ? undefined : result.errors.slice(0, 3),
    });
    return { ok: result.ok, data: result.data, errors: result.errors, repaired: result.repaired };
  }
  const result = validateJobAIInsight(raw);
  reportDiagnostics({
    ok: result.ok,
    latencyMs: Date.now() - startedAt,
    payloadChars,
    repaired: result.repaired,
    validationErrors: result.ok ? undefined : result.errors.slice(0, 3),
  });
  return { ok: result.ok, data: result.data, errors: result.errors, repaired: result.repaired };
}
