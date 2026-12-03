// Widget settings, "talk to a person" hand-offs and booking requests.
import { Env, Business, json, sha256, readJson, EMAIL, originAllowed, LIMITS } from './lib';

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);

async function loadBusiness(env: Env, id: unknown) {
  return env.DB.prepare('SELECT * FROM businesses WHERE id = ?').bind(String(id || '')).first<Business>();
}

const bump = (env: Env, key: string, window: number) => env.DB.prepare(
  'INSERT INTO rate_limits (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key, window) DO UPDATE SET count = count + 1 RETURNING count',
).bind(key, window).first<{ count: number }>();

// Per visitor: 5 requests per 10 minutes. Per business: a daily cap, so nobody can flood the owner's inbox.
async function tooMany(req: Request, env: Env, biz: Business, kind: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const mine = await bump(env, await sha256(`${day}:${ip}:${biz.id}:${kind}`), Math.floor(Date.now() / 600_000));
  if ((mine?.count ?? 0) > 5) return true;
  const all = await bump(env, `leads:${biz.id}:${day}`, 0);
  return (all?.count ?? 0) > LIMITS.leadsPerBusinessPerDay;
}

// Thistle's prices, worked out on the server so an edited page can't send a fake quote. [small or medium, large]
const THISTLE: Record<string, [number, number]> = {
  'Free trial day': [0, 0], 'Full day': [28, 34], 'Half day, morning': [18, 18], 'Half day, afternoon': [18, 18],
  'Pack of ten full days': [260, 320], 'Groom: Bath and brush': [38, 48], 'Groom: Full groom': [45, 60],
};
function quote(service: string, large: boolean): string | null {
  const board = service.match(/^Boarding, (\d{1,2}) nights?$/);
  if (board) { const n = Number(board[1]); return n >= 1 && n <= 21 ? `£${n * (large ? 55 : 45)}` : null; }
  const p = THISTLE[service];
  if (!p) return null;
  const v = p[large ? 1 : 0];
  return v ? `£${v}` : 'Free';
}

// GET /api/widget-config?business=thistle
export async function widgetConfig(req: Request, env: Env): Promise<Response> {
  const biz = await loadBusiness(env, new URL(req.url).searchParams.get('business'));
  if (!biz) return json({ error: 'Unknown business.' }, 404);
  const s = JSON.parse(biz.settings || '{}');
  return json({ business: biz.id, name: biz.name, ...s }, 200, { 'cache-control': 'public, max-age=300' });
}

async function saveLead(env: Env, biz: Business, lead: { conversationId: string | null; kind: 'handoff' | 'booking'; name: string; email: string; summary: string; details: Record<string, unknown> }) {
  const row = await env.DB.prepare(
    'INSERT INTO leads (business_id, conversation_id, kind, name, email, summary, details) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id, created_at',
  ).bind(biz.id, lead.conversationId, lead.kind, lead.name, lead.email, lead.summary, JSON.stringify(lead.details)).first<{ id: number; created_at: string }>();

  // The last few chat messages go with the alert, so the team has the context. Only this business's chats.
  let transcript: { role: string; content: string }[] = [];
  if (lead.conversationId) {
    const { results } = await env.DB.prepare(
      'SELECT m.role, m.content FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE m.conversation_id = ? AND c.business_id = ? ORDER BY m.id DESC LIMIT 10',
    ).bind(lead.conversationId, biz.id).all<{ role: string; content: string }>();
    transcript = results.reverse();
  }
  await env.DB.prepare('INSERT INTO outbox (business_id, type, payload) VALUES (?, ?, ?)')
    .bind(biz.id, 'lead.created', JSON.stringify({ lead_id: row?.id, created_at: row?.created_at, business: biz.name, to: biz.lead_email, ...lead, transcript })).run();
  return row?.id;
}

// Shared start of both requests: short JSON, a known business, and a site that business allows.
async function start(req: Request, env: Env): Promise<{ b: Record<string, unknown>; biz: Business } | Response> {
  const b = await readJson(req);
  if (!b) return json({ error: 'Send a short JSON request.' }, 400);
  const biz = await loadBusiness(env, b.business);
  if (!biz) return json({ error: 'Unknown business.' }, 404);
  if (!originAllowed(req, biz.allowed_origins)) return json({ error: 'This site is not allowed to send requests here.' }, 403);
  return { b, biz };
}

// POST /api/handoff  { business, conversationId?, name, email, question }
export async function handoff(req: Request, env: Env): Promise<Response> {
  const s = await start(req, env);
  if (s instanceof Response) return s;
  const { b, biz } = s;
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), question = clean(b.question, 1000);
  if (!EMAIL.test(email)) return json({ error: 'Enter a valid email so the team can reply.' }, 400);
  if (!question) return json({ error: 'Add your question so the team knows what to answer.' }, 400);
  if (await tooMany(req, env, biz, 'lead')) return json({ error: 'You have sent a few requests already. Please try again in a few minutes.' }, 429);
  const conversationId = /^[a-z0-9-]{8,64}$/i.test(String(b.conversationId || '')) ? String(b.conversationId) : null;
  const id = await saveLead(env, biz, { conversationId, kind: 'handoff', name: name || 'Website visitor', email, summary: question, details: { question } });
  return json({ ok: true, id });
}

// POST /api/booking  { business, service, when, size, dog, name, email }
export async function booking(req: Request, env: Env): Promise<Response> {
  const s = await start(req, env);
  if (s instanceof Response) return s;
  const { b, biz } = s;
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), dog = clean(b.dog, 60);
  const service = clean(b.service, 80), when = clean(b.when, 120);
  const large = /large/i.test(String(b.size || ''));
  const size = large ? 'Large dog' : 'Small or medium dog';
  if (!name || !dog || !service || !when) return json({ error: 'Please fill in every field.' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'Enter a valid email so we can confirm your booking.' }, 400);
  const price = biz.id === 'thistle' ? quote(service, large) : (clean(b.price, 20) || 'to confirm');
  if (price === null) return json({ error: 'Please choose one of the services on the page.' }, 400);
  if (await tooMany(req, env, biz, 'lead')) return json({ error: 'You have sent a few requests already. Please try again in a few minutes.' }, 429);
  const summary = `${service} for ${dog} (${size}): ${when}. Quoted ${price}.`;
  const id = await saveLead(env, biz, { conversationId: null, kind: 'booking', name, email, summary, details: { service, when, size, dog, price } });
  return json({ ok: true, id });
}
