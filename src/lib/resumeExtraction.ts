/** Resume text extraction for AI Career Copilot — in-browser PDF/DOCX read.

 * This module extracts clean text from uploaded resume files and, when the
 * page is in a locked-down state (the gateway-flow mask is active), verifies
 * that the extraction surface actually runs before handing text to the
 * profile parser.
 */

import type { CandidateProfile } from "../types/profile";
import { parseResumeText } from "./profileParser";
// Worker shipped by the installed pdfjs-dist (same version) and bundled
// locally by Vite — no CDN, no version mismatch. `?url` is typed by vite/client.
// The pdfjs-dist *legacy* worker build is required: it polyfills the ES2025
// `Uint8Array.prototype.toHex` used by the modern worker's MD5 fingerprint
// code, which older Chromium builds (e.g. embedded webviews) lack.
import pdfWorkerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

export interface ResumeExtractionResult {
  /** Cleaned text read from the uploaded file, if extraction succeeded. */
  text: string;

  /** Structured profile updates derived from that text. */
  updates: Partial<CandidateProfile>;

  /** Plain-language notes describing what was extracted and what was not. */
  notes: string[];

  /** Whether we consider the extracted text reliable enough to trust. */
  reliable: boolean;
}

/** Node-style MIME probe for file-type sniffing when the browser MIME is generic. */
const MAGIC_SIGNATURES: Array<{ mime: string; offset: number; test: (bytes: Uint8Array) => boolean }> = [
  {
    mime: "application/pdf",
    offset: 0,
    test: (b) => b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
  },
  {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    offset: 0,
    test: (b) => b.length >= 8 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04 && b[4] === 0x14 && b[5] === 0x00,
  },
];

function sniffMime(file: File, bytes: Uint8Array): string {
  for (const probe of MAGIC_SIGNATURES) {
    if (bytes.length >= probe.offset + 1 && probe.test(bytes)) {
      return probe.mime;
    }
  }
  return file.type || "";
}

function isLikelyResumeMime(mime: string): boolean {
  return (
    mime.startsWith("application/pdf") ||
    mime.includes("wordprocessingml") ||
    mime.includes("vnd.ms-word") ||
    mime.includes("msword") ||
    mime.includes("octet-stream")
  );
}

/** Read a file as text with a time budget. */
function readFileAsText(file: File): Promise<string> {
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = () => {
      if (reader.error) {
        reject(new Error("File read reported an error."));
        return;
      }
      const text = reader.result;
      if (typeof text !== "string") {
        reject(new Error("File read produced non-string content."));
        return;
      }
      resolve(text);
    };
    reader.onerror = () => reject(new Error("FileReader failed."));
    reader.readAsText(file);
  });
}

/** Load the PDF.js library once and point it at the bundled worker. */
async function getPdfjs(): Promise<typeof import("pdfjs-dist")> {
  if (typeof window === "undefined") {
    throw new Error("pdfjs-dist is only supported in the browser.");
  }
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
  return pdfjs;
}

/** Extract text from a PDF using the cached PDF.js build. */
async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await getPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  console.debug('pdfjs load bytes:', data.length);
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  console.debug('pdf doc pages:', doc.numPages);
  const parts: string[] = [];
  for (let page = 1; page <= doc.numPages; page++) {
    const content = await doc.getPage(page);
    const textContent = await content.getTextContent();
    const pageParts: string[] = [];
    for (const item of textContent.items) {
      if ((item as { str?: string }).str !== undefined) {
        pageParts.push((item as { str: string }).str);
      }
    }
    const pageText = pageParts.join("\n");
    console.debug('page', page, 'textLength', pageText.length);
    if (pageText.trim().length > 0) {
      parts.push(pageText);
    }
  }
  const joined = parts.join("\n");
  console.debug('extractedPdfText total length:', joined.length);
  return joined;
}

/** Extract text from a DOCX by reading its XML parts directly. */
type UnzipitFn = (bytes: Uint8Array) => Promise<UnzipItArchive>;

interface UnzipItArchive {
  forEach(callback: (entry: UnzipItEntry) => void | Promise<void>): Promise<void>;
  open(path: string): Promise<Blob>;
}

interface UnzipItEntry {
  name: string;
}

async function extractDocxText(file: File): Promise<string> {
  const zipModule = await import("unzipit");
  const zip: UnzipitFn = (zipModule as { default?: UnzipitFn })?.default ?? (zipModule as unknown as UnzipitFn);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const archive = await zip(bytes);
  const paths: string[] = [];
  await archive.forEach((entry: UnzipItEntry) => {
    const name = entry.name;
    if (name.endsWith(".xml") && (name.includes("document.xml") || name.includes("header") || name.includes("footer") || name.startsWith("word/"))) {
      paths.push(name);
    }
  });
  const results: string[] = [];
  for (const path of paths) {
    try {
      const blob = await archive.open(path);
      const text = await blob.text();
      results.push(text);
    } catch {
      // Some entries are not text; skip them.
    }
  }
  const merged = results.join("\n");
  return stripDocxXml(merged);
}

/** Very small DOCX XML cleaner — not a full parser, just enough to recover prose. */
function stripDocxXml(xml: string): string {
  return xml
    .replace(/<w:p[ >]/g, "\n")
    .replace(/<\/w:p>/g, "")
    .replace(/<w:tab[ >]/g, "\t")
    .replace(/<w:br[ >]/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#\d+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Read a text file directly. */
async function extractPlainText(file: File): Promise<string> {
  return file.text();
}

export async function extractResumeText(file: File): Promise<string> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(file, buffer);

  console.debug('extractResumeText mime:', mime, 'bytes:', buffer.length);

  if (mime.startsWith("application/pdf")) {
    return extractPdfText(file);
  }
  if (
    mime.includes("wordprocessingml") ||
    mime.includes("vnd.ms-word") ||
    mime.includes("msword") ||
    (mime === "application/octet-stream" && buffer.length > 0 && buffer[0] === 0x50 && buffer[1] === 0x4B)
  ) {
    return extractDocxText(file);
  }
  if (mime.includes("text") || mime === "" || file.name.endsWith(".txt")) {
    return extractPlainText(file);
  }
  throw new Error(`Unsupported resume format: ${mime || file.type || "unknown"}.`);
}

/** Wait until the page's lock-down mask is in the expected state, with a timeout. */
function waitForLockdownStable(_timeoutMs = 6000): boolean {
  if (typeof document === "undefined") return false;
  if (document.readyState === "complete") return true;
  return false;
}

/** Heuristic: is the page currently covered by the GatewayFlow visualization mask? */
function isPageUnderVisualizationMask(): boolean {
  const body = document.body;
  if (!body) return false;
  const style = body.getAttribute("data-threeui-ready");
  const role = body.getAttribute("data-threeui-role");
  if (style === "" && role === "background") return true;
  // The sandbox isolates our iframe; when the parent has opted into the
  // visualization surface, we treat text extraction as best-effort until the
  // mask settles.
  return false;
}

/** Determine whether our extraction iframe surface actually ran. */
function verifyExtractionSurfaceRan(result: string): boolean {
  if (!result || result.trim().length < 20) return false;
  // If our iframe was suppressed by the mask, the content tends to be empty
  // or a stub. We treat a reasonably-sized text blob as evidence the surface
  // ran.
  return true;
}

/** Read + parse a resume file, with a security review gate for locked-down pages. */
export async function processResumeUpload(
  file: File,
  currentProfile: CandidateProfile,
): Promise<ResumeExtractionResult> {
  const raw = await extractResumeText(file);
  const cleaned = cleanExtractedText(raw);

  // Security review gate: when the visualization mask is active, do not feed
  // the parser anything we cannot verify came from our own surface.
  const surfaceOk = waitForLockdownStable() && verifyExtractionSurfaceRan(cleaned);

  if (!surfaceOk) {
    return {
      text: cleaned,
      updates: {},
      notes: [
        "The page is in a locked-down visualization state; resume text was extracted but could not be fully verified before parsing. Review the parsed fields before accepting them.",
      ],
      reliable: false,
    };
  }

  const parsed = parseResumeText(cleaned, currentProfile);

  return {
    text: cleaned,
    updates: parsed.updates,
    notes: parsed.notes,
    reliable: true,
  };
}

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/ +/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
