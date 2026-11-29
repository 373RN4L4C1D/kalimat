// POST { name, base64 } -> { text } : plain text from .txt .md .html .pdf .docx .odt (no OCR).
import { unzipSync } from 'npm:fflate@0.8.3';
import { extractText as pdfText, getDocumentProxy } from 'npm:unpdf@2.2.3';
import { APP_SECRET } from '../_shared/secret.ts';
import { extractText } from '../_shared/extractText.ts';

const MAX_BYTES = 10 * 1024 * 1024;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-app-secret',
};

function fromBase64(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

  if (req.headers.get('x-app-secret') !== APP_SECRET) return json({ error: 'unauthorised' }, 401);
  const { name, base64 } = await req.json().catch(() => ({}));
  if (typeof name !== 'string' || typeof base64 !== 'string') return json({ error: 'name and base64 required' }, 400);
  const bytes = fromBase64(base64.replace(/^data:[^,]*,/, ''));
  if (bytes.length > MAX_BYTES) return json({ error: 'file larger than 10 MB' }, 413);

  try {
    const text = await extractText(name, bytes, { unzipSync, getDocumentProxy, extractText: pdfText as any });
    if (!text) return json({ error: 'no text found (scanned image? OCR is not supported yet)', code: 'empty' }, 422);
    return json({ text });
  } catch (e) {
    return json({ error: String(e instanceof Error ? e.message : e) }, 422);
  }
});
