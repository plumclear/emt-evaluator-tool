/* Cloudflare Worker for the evaluator tool.
   It serves the page from public/ and answers /api/save, the relay between the page and the
   county Power Automate flow. The flow address and the evaluator code live in Cloudflare as
   secrets (FLOW_URL, UPLOAD_CODE), so neither is ever in the page. A PDF passes through here in
   memory and is not kept or logged.

   Without FLOW_URL the relay can instead email the PDF as an attachment (Cloudflare Email
   Sending, binding EMAIL) from MAIL_FROM to MAIL_TO, both secrets. A flow on the mailbox then
   files the attachment.

   GET  /api/save                      -> { configured: true|false }
   POST /api/save { code, check:true } -> { ok } (checks the evaluator code only)
   POST /api/save { code, fileName, pdfBase64 } -> { ok } once the flow has filed the PDF */

const MAX_B64 = 6 * 1024 * 1024;          // about 4.5 MB of PDF; a sheet is under 0.2 MB
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function reply(status, body) { return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS }); }
function mailReady(env) { return !!(env && env.EMAIL && env.MAIL_TO && env.MAIL_FROM); }
function configured(env) { return !!(env && env.UPLOAD_CODE && (env.FLOW_URL || mailReady(env))); }

/* Compares without stopping at the first different character. */
function sameText(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function cleanName(name) {
  if (typeof name !== 'string') return null;
  const n = name.replace(/[\u0000-\u001f\u007f"*:<>?\\/|#%&{}~]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/\.pdf$/i.test(n) || n.length < 5 || n.length > 180 || n.startsWith('.')) return null;
  return n;
}

async function save(request, env) {
  if (!configured(env)) return reply(503, { ok: false, error: 'not_configured' });
  const sent = +request.headers.get('content-length') || 0;
  if (sent > MAX_B64 + 4096) return reply(413, { ok: false, error: 'too_large' });
  let body;
  try { body = await request.json(); } catch (e) { return reply(400, { ok: false, error: 'bad_request' }); }
  if (!body || typeof body.code !== 'string' || !sameText(body.code.trim(), String(env.UPLOAD_CODE).trim())) {
    await new Promise((r) => setTimeout(r, 600));
    return reply(401, { ok: false, error: 'bad_code' });
  }
  if (body.check === true) return reply(200, { ok: true });

  const fileName = cleanName(body.fileName), pdf = body.pdfBase64;
  if (!fileName) return reply(400, { ok: false, error: 'bad_name' });
  if (typeof pdf !== 'string' || pdf.length > MAX_B64 || !/^JVBERi0[A-Za-z0-9+/]+={0,2}$/.test(pdf)) {
    return reply(400, { ok: false, error: 'not_a_pdf' });
  }
  if (!env.FLOW_URL) return mail(env, fileName, pdf);
  let res;
  try {
    res = await fetch(env.FLOW_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, pdfBase64: pdf })
    });
  } catch (e) { return reply(502, { ok: false, error: 'flow_unreachable' }); }
  if (res.status >= 200 && res.status < 300) return reply(200, { ok: true, fileName });
  return reply(502, { ok: false, error: 'flow_failed', status: res.status });
}

/* Emails the PDF. Only the error code goes back, never the message, which can name addresses. */
async function mail(env, fileName, pdf) {
  try {
    await env.EMAIL.send({
      to: String(env.MAIL_TO).trim(),
      from: String(env.MAIL_FROM).trim(),
      subject: 'EMT evaluation PDF: ' + fileName,
      text: 'Evaluation sheet attached: ' + fileName,
      attachments: [{ content: pdf, filename: fileName, type: 'application/pdf', disposition: 'attachment' }]
    });
  } catch (e) {
    return reply(502, { ok: false, error: 'mail_failed', code: (e && typeof e.code === 'string') ? e.code : null });
  }
  return reply(200, { ok: true, fileName, via: 'mail' });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/api/save') {
      if (request.method === 'GET') return reply(200, { configured: configured(env) });
      if (request.method === 'POST') return save(request, env);
      return reply(405, { ok: false, error: 'method_not_allowed' });
    }
    if (path === '/api' || path.startsWith('/api/')) return reply(404, { ok: false, error: 'not_found' });
    return env.ASSETS.fetch(request);
  }
};
