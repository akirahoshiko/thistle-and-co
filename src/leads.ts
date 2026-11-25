// Widget settings, "talk to a person" hand-offs and booking requests.
import { Env, Business, json, sha256 } from './lib';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

async function loadBusiness(env: Env, id: unknown) {
  return env.DB.prepare('SELECT * FROM businesses WHERE id = ?').bind(String(id || '')).first<Business>();
}

// Same per-visitor limit idea as the chat, but tighter: 5 requests per 10 minutes.
async function tooMany(req: Request, env: Env, biz: Business, kind: string): Promise<boolean> {
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const key = await sha256(`${new Date().toISOString().slice(0, 10)}:${ip}:${biz.id}:${kind}`);
  const window = Math.floor(Date.now() / 600_000);
  const row = await env.DB.prepare(
    'INSERT INTO rate_limits (key, window, count) VALUES (?, ?, 1) ON CONFLICT(key, window) DO UPDATE SET count = count + 1 RETURNING count',
  ).bind(key, window).first<{ count: number }>();
  return (row?.count ?? 0) > 5;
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

  // The last few chat messages go with the alert, so the team has the context.
  let transcript: { role: string; content: string }[] = [];
  if (lead.conversationId) {
    const { results } = await env.DB.prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 10')
      .bind(lead.conversationId).all<{ role: string; content: string }>();
    transcript = results.reverse();
  }
  await env.DB.prepare('INSERT INTO outbox (business_id, type, payload) VALUES (?, ?, ?)')
    .bind(biz.id, 'lead.created', JSON.stringify({ lead_id: row?.id, created_at: row?.created_at, business: biz.name, to: biz.lead_email, ...lead, transcript })).run();
  return row?.id;
}

// POST /api/handoff  { business, conversationId?, name, email, question }
export async function handoff(req: Request, env: Env): Promise<Response> {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
  const biz = await loadBusiness(env, b.business);
  if (!biz) return json({ error: 'Unknown business.' }, 404);
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), question = clean(b.question, 1000);
  if (!EMAIL.test(email)) return json({ error: 'Enter a valid email so the team can reply.' }, 400);
  if (!question) return json({ error: 'Add your question so the team knows what to answer.' }, 400);
  if (await tooMany(req, env, biz, 'lead')) return json({ error: 'You have sent a few requests already. Please try again in a few minutes.' }, 429);
  const conversationId = /^[a-z0-9-]{8,64}$/i.test(String(b.conversationId || '')) ? String(b.conversationId) : null;
  const id = await saveLead(env, biz, { conversationId, kind: 'handoff', name: name || 'Website visitor', email, summary: question, details: { question } });
  return json({ ok: true, id });
}

// POST /api/booking  { business, service, when, size, dog, name, email, price }
export async function booking(req: Request, env: Env): Promise<Response> {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
  const biz = await loadBusiness(env, b.business);
  if (!biz) return json({ error: 'Unknown business.' }, 404);
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), dog = clean(b.dog, 60);
  const service = clean(b.service, 80), when = clean(b.when, 120), size = clean(b.size, 40), price = clean(b.price, 20);
  if (!name || !dog || !service || !when) return json({ error: 'Please fill in every field.' }, 400);
  if (!EMAIL.test(email)) return json({ error: 'Enter a valid email so we can confirm your booking.' }, 400);
  if (await tooMany(req, env, biz, 'lead')) return json({ error: 'You have sent a few requests already. Please try again in a few minutes.' }, 429);
  const summary = `${service} for ${dog} (${size}): ${when}. Quoted ${price}.`;
  const id = await saveLead(env, biz, { conversationId: null, kind: 'booking', name, email, summary, details: { service, when, size, dog, price } });
  return json({ ok: true, id });
}
