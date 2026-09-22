import { createServer } from 'http';
import { once } from 'events';
import { stdout as stdoutStream } from 'process';

function log(...args: any[]) {
  const line = args.map((a) => (a == null ? String(a) : typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
  stdoutStream.write(line + '\n');
}
const FALLBACK_PDF = [
  '%PDF-1.4',
  '1 0 obj',
  '<< /Type /Catalog /Pages 2 0 R >>',
  'endobj',
  '2 0 obj',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  'endobj',
  '3 0 obj',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  'endobj',
  '4 0 obj',
  '<< /Length 88 >>',
  'stream',
  'BT',
  '/F1 18 Tf',
  '70 730 Td',
  '(Alex Chen) Tj',
  '0 -40 Td',
  '/F1 11 Tf',
  '(alexchen@example.com | +1-555-012-3456 | Seattle, WA) Tj',
  '0 -40 Td',
  '(Full-stack developer. Seeking AI Engineer, Backend Engineer.) Tj',
  '0 -40 Td',
  '(Skills: Python, TypeScript, React, FastAPI, Docker, PostgreSQL, AWS, PyTorch, LangChain, RAG.) Tj',
  '0 -40 Td',
  '(Experience: Full-Stack Engineer at Acme Labs | Jan 2025 - Present) Tj',
  '0 -40 Td',
  '(Education: University of Washington, Bachelor of Science in Computer Science, Class of 2025) Tj',
  '0 -40 Td',
  '(Expected salary range: $95,000 - $125,000 USD) Tj',
  'ET',
  'endstream',
  'endobj',
  '5 0 obj',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  'endobj',
  'xref',
  '0 6',
  '0000000000 65535 f',
  '0000000009 00000 n',
  '0000000058 00000 n',
  '0000000115 00000 n',
  '0000000266 00000 n',
  '0000000502 00000 n',
  'trailer',
  '<< /Size 6 /Root 1 0 R >>',
  'startxref',
  '631',
  '%%EOF',
].join('\n');

function makeFile(bytes: Buffer): File {
  return new File([bytes], 'Alex_Chen_NewGrad_2026_Updated.pdf', { type: 'application/pdf' });
}

const mockProfile = {
  fullName: 'Alex Chen',
  email: 'alex@example.com',
  phone: '+1-555-0123',
  location: 'Seattle, WA',
  headline: 'Software Engineer Resume',
  summary: 'Mock profile summary.',
  skills: [],
  experience: [],
  education: [],
  projects: [],
  targetRoles: [],
  expectedSalaryRange: '',
  resumeFileName: '',
  profileCompleteness: 90,
} as const;

async function main() {
  log('creating server');
  const server = createServer((req, res) => {
    log('request', req.url);
    if (req.url === '/samples/Alex_Chen_NewGrad_2026_Updated.pdf') {
      const body = Buffer.from(FALLBACK_PDF);
      log('serving pdf bytes', body.length);
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end(body);
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  server.listen(0, '127.0.0.1', () => {
    log('server listening');
    const port = (server.address() as any).port;
    log('server port', port);
  });

  await once(server, 'listening');
  const port = (server.address() as any).port;
  log('resolved port', port);

  try {
    log('importing extraction module');
    const { extractResumeText } = await import('src/lib/resumeExtraction');
    log('imported extraction module');
    const { parseResumeText } = await import('src/lib/profileParser');
    log('imported parser module');

    const file = makeFile(Buffer.from(FALLBACK_PDF));
    log('starting extraction for file:', file.name, file.size);
    const text = await extractResumeText(file);
    log('extraction returned text length:', text.length);
    log('extraction returned text preview:', text.slice(0, 400).replace(/\n/g, ' '));
    const result = parseResumeText(text, mockProfile as any);

    log('PDF bytes served:', FALLBACK_PDF.length);
    log('Parsed updates:', JSON.stringify(result.updates, null, 2));
    log('Notes:', result.notes.join(' | '));

    log('check complete');
    server.close();
    process.exit(0);
  } catch (err) {
    log('error during extraction:', err && (err.stack || err.message || err));
    server.close();
    process.exit(1);
  }
}

main();
