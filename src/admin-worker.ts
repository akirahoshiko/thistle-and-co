// Admin Worker: the owner's dashboard and its API, on its own address so Cloudflare Access can protect all of it.
// Sign-in: a Cloudflare Access token (Cf-Access-Jwt-Assertion), checked here too; or the private admin key for scripts.
import { Env, FaqEntry, json, embed, isAdmin, readJson } from './lib';
import { handleChat } from './chat';

interface AdminEnv extends Env { BUSINESS: string; ACCESS_TEAM_DOMAIN?: string; ACCESS_AUD?: string }

/* ---------- Cloudflare Access token check ---------- */
let jwks: { keys: JsonWebKey[]; at: number } | null = null;
const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
async function accessUser(req: Request, env: AdminEnv): Promise<string | null> {
  const token = req.headers.get('cf-access-jwt-assertion');
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  const header = JSON.parse(new TextDecoder().decode(b64url(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64url(p)));
  const team = `https://${env.ACCESS_TEAM_DOMAIN}`;
  if (payload.iss !== team || !(Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(env.ACCESS_AUD) || payload.exp * 1000 < Date.now()) return null;
  if (!jwks || Date.now() - jwks.at > 3600_000) jwks = { keys: (await (await fetch(`${team}/cdn-cgi/access/certs`)).json() as { keys: JsonWebKey[] }).keys, at: Date.now() };
  const jwk = jwks.keys.find(k => (k as { kid?: string }).kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
  return ok ? String(payload.email || 'owner') : null;
}

/* ---------- helpers ---------- */
const BODY = async (req: Request) => (await readJson(req, 16384)) || {};
const txt = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
async function indexEntry(env: AdminEnv, f: FaqEntry) {
  const [v] = await embed(env, [`${f.question}\n${f.answer}`]);
  await env.FAQ_INDEX.upsert([{ id: `${f.business_id}-${f.id}`, values: v, metadata: { business_id: f.business_id, faq_id: f.id, topic: f.topic } }]);
}

/* ---------- API ---------- */
async function api(req: Request, env: AdminEnv, path: string, who: string): Promise<Response> {
  const B = env.BUSINESS, DB = env.DB, m = req.method;

  if (path === '/api/me') return json({ user: who, business: B });

  if (path === '/api/overview') {
    const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 7));
    const since = `datetime('now', '-${days} days')`;
    const r = await DB.batch([
      DB.prepare(`SELECT COUNT(*) n, SUM(started_at >= datetime('now','start of day')) today FROM conversations WHERE business_id = ? AND started_at >= ${since}`).bind(B),
      DB.prepare(`SELECT COALESCE(SUM(m.answered = 1),0) a, COALESCE(SUM(m.answered = 0),0) f FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.business_id = ? AND m.role = 'assistant' AND m.created_at >= ${since}`).bind(B),
      DB.prepare(`SELECT COUNT(*) n, COALESCE(SUM(status = 'new'),0) fresh FROM leads WHERE business_id = ? AND created_at >= ${since}`).bind(B),
      DB.prepare(`SELECT COUNT(*) n FROM unanswered WHERE business_id = ? AND resolved = 0`).bind(B),
      DB.prepare(`SELECT f.topic, COUNT(*) n FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN faq_entries f ON f.id = json_extract(m.sources, '$[0]') WHERE m.answered = 1 AND c.business_id = ? AND m.created_at >= ${since} GROUP BY f.topic ORDER BY n DESC LIMIT 6`).bind(B),
      DB.prepare(`SELECT * FROM (
          SELECT 'lead' kind, created_at at, name || CASE kind WHEN 'booking' THEN ' sent a booking request' ELSE ' asked the team a question' END text, summary detail FROM leads WHERE business_id = ?1
          UNION ALL SELECT 'unanswered', last_asked, 'Could not answer: "' || question || '"', 'Asked ' || times_asked || CASE times_asked WHEN 1 THEN ' time' ELSE ' times' END FROM unanswered WHERE business_id = ?1 AND resolved = 0
          UNION ALL SELECT 'answered', m.created_at, 'Answered a question', substr(m.content, 1, 90) FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.business_id = ?1 AND m.role = 'assistant' AND m.answered = 1
          UNION ALL SELECT 'faq', updated_at, 'Answer updated: ' || question, topic FROM faq_entries WHERE business_id = ?1 AND updated_at > (SELECT MIN(updated_at) FROM faq_entries WHERE business_id = ?1)
        ) ORDER BY at DESC LIMIT 8`).bind(B),
      DB.prepare(`SELECT id, question, times_asked, last_asked FROM unanswered WHERE business_id = ? AND resolved = 0 ORDER BY times_asked DESC, last_asked DESC LIMIT 3`).bind(B),
      DB.prepare(`SELECT id, kind, name, email, summary, created_at FROM leads WHERE business_id = ? AND status = 'new' ORDER BY id DESC LIMIT 3`).bind(B),
    ]);
    const one = (i: number) => (r[i].results[0] || {}) as Record<string, number>;
    return json({
      days, conversations: one(0).n || 0, today: one(0).today || 0, answered: one(1).a || 0, forwarded: one(1).f || 0,
      leads: one(2).n || 0, newLeads: one(2).fresh || 0, unanswered: one(3).n || 0,
      topics: r[4].results, activity: r[5].results, attention: { unanswered: r[6].results, leads: r[7].results },
    });
  }

  if (path === '/api/conversations' && m === 'GET') {
    const { results } = await DB.prepare(`SELECT c.id, c.started_at, c.last_at, c.page,
        (SELECT content FROM messages WHERE conversation_id = c.id AND role = 'visitor' ORDER BY id LIMIT 1) first,
        (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id AND role = 'visitor') questions,
        (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id AND role = 'assistant' AND answered = 0) forwarded,
        (SELECT COUNT(*) FROM leads WHERE conversation_id = c.id) leads
      FROM conversations c WHERE c.business_id = ? ORDER BY c.last_at DESC LIMIT 100`).bind(B).all();
    return json({ conversations: results });
  }
  const conv = path.match(/^\/api\/conversations\/([a-z0-9-]+)$/i);
  if (conv) {
    const c = await DB.prepare('SELECT id FROM conversations WHERE id = ? AND business_id = ?').bind(conv[1], B).first();
    if (!c) return json({ error: 'Conversation not found.' }, 404);
    const { results } = await DB.prepare(`SELECT m.role, m.content, m.answered, m.created_at,
        (SELECT group_concat(t, ', ') FROM (SELECT DISTINCT f.topic t FROM json_each(m.sources) s JOIN faq_entries f ON f.id = s.value)) topics
      FROM messages m WHERE m.conversation_id = ? ORDER BY m.id`).bind(conv[1]).all();
    return json({ messages: results });
  }

  if (path === '/api/leads' && m === 'GET') {
    const { results } = await DB.prepare('SELECT id, kind, name, email, summary, details, status, created_at FROM leads WHERE business_id = ? ORDER BY id DESC LIMIT 200').bind(B).all();
    return json({ leads: results });
  }
  const lead = path.match(/^\/api\/leads\/(\d+)$/);
  if (lead && m === 'POST') {
    const s = txt((await BODY(req)).status, 20);
    if (!['new', 'contacted', 'closed'].includes(s)) return json({ error: 'Status must be new, contacted or closed.' }, 400);
    await DB.prepare('UPDATE leads SET status = ? WHERE id = ? AND business_id = ?').bind(s, Number(lead[1]), B).run();
    return json({ ok: true });
  }

  if (path === '/api/unanswered' && m === 'GET') {
    const { results } = await DB.prepare('SELECT id, question, times_asked, last_asked FROM unanswered WHERE business_id = ? AND resolved = 0 ORDER BY times_asked DESC, last_asked DESC').bind(B).all();
    return json({ unanswered: results });
  }
  const un = path.match(/^\/api\/unanswered\/(\d+)\/(answer|dismiss)$/);
  if (un && m === 'POST') {
    const id = Number(un[1]);
    const row = await DB.prepare('SELECT * FROM unanswered WHERE id = ? AND business_id = ?').bind(id, B).first<{ question: string }>();
    if (!row) return json({ error: 'Question not found.' }, 404);
    if (un[2] === 'answer') {
      const b = await BODY(req);
      const topic = txt(b.topic, 40), question = txt(b.question, 300) || row.question, answer = txt(b.answer, 1200);
      if (!topic || !answer) return json({ error: 'Add a topic and an answer.' }, 400);
      const f = await DB.prepare('INSERT INTO faq_entries (business_id, topic, question, answer) VALUES (?, ?, ?, ?) RETURNING *').bind(B, topic, question, answer).first<FaqEntry>();
      await indexEntry(env, f!);
      await DB.prepare('UPDATE unanswered SET resolved = 1 WHERE id = ?').bind(id).run();
      return json({ ok: true, faq: f });
    }
    await DB.prepare('UPDATE unanswered SET resolved = 1 WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  if (path === '/api/faq' && m === 'GET') {
    const { results } = await DB.prepare('SELECT id, topic, question, answer, updated_at FROM faq_entries WHERE business_id = ? AND active = 1 ORDER BY topic, id').bind(B).all();
    return json({ faq: results });
  }
  if (path === '/api/faq' && m === 'POST') {
    const b = await BODY(req);
    const topic = txt(b.topic, 40), question = txt(b.question, 300), answer = txt(b.answer, 1200);
    if (!topic || !question || !answer) return json({ error: 'Fill in the topic, question and answer.' }, 400);
    const f = await DB.prepare('INSERT INTO faq_entries (business_id, topic, question, answer) VALUES (?, ?, ?, ?) RETURNING *').bind(B, topic, question, answer).first<FaqEntry>();
    await indexEntry(env, f!);
    return json({ ok: true, faq: f });
  }
  const faq = path.match(/^\/api\/faq\/(\d+)$/);
  if (faq && m === 'PUT') {
    const b = await BODY(req);
    const topic = txt(b.topic, 40), question = txt(b.question, 300), answer = txt(b.answer, 1200);
    if (!topic || !question || !answer) return json({ error: 'Fill in the topic, question and answer.' }, 400);
    const f = await DB.prepare("UPDATE faq_entries SET topic = ?, question = ?, answer = ?, updated_at = datetime('now') WHERE id = ? AND business_id = ? AND active = 1 RETURNING *")
      .bind(topic, question, answer, Number(faq[1]), B).first<FaqEntry>();
    if (!f) return json({ error: 'Answer not found.' }, 404);
    await indexEntry(env, f);
    return json({ ok: true, faq: f });
  }
  if (faq && m === 'DELETE') {
    await DB.prepare("UPDATE faq_entries SET active = 0, updated_at = datetime('now') WHERE id = ? AND business_id = ?").bind(Number(faq[1]), B).run();
    await env.FAQ_INDEX.deleteByIds([`${B}-${Number(faq[1])}`]);
    return json({ ok: true });
  }

  // Ask the assistant as a visitor would, without saving anything.
  if (path === '/api/try' && m === 'POST') {
    const b = await BODY(req);
    const inner = new Request(`https://admin.internal/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-token': env.ADMIN_TOKEN },
      body: JSON.stringify({ business: B, message: txt(b.message, 500), debug: true }),
    });
    const out = await (await handleChat(inner, env)).json() as Record<string, unknown>;
    const d = (out.debug || {}) as Record<string, unknown>;
    return json({ kind: out.kind, text: out.text || out.error, sources: out.sources || [], reason: d.reason || null, model: d.model || null });
  }

  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(req: Request, env: AdminEnv): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req); // the page itself holds no data
    const who = (await accessUser(req, env)) || (isAdmin(req, env) ? 'admin key' : null);
    if (!who) return json({ error: 'Sign in to see this.', signIn: true }, 401);
    // Changes must come from this admin page as JSON. A sign-in cookie riding along on a request from another site is refused.
    if (req.method !== 'GET') {
      const origin = req.headers.get('origin'), site = req.headers.get('sec-fetch-site');
      const fromHere = origin ? origin === url.origin : (!site || site === 'same-origin' || site === 'none');
      if (!fromHere || !(req.headers.get('content-type') || '').includes('application/json')) return json({ error: 'Not allowed.' }, 403);
    }
    try { return await api(req, env, url.pathname, who); }
    catch (err) { console.error('admin api', url.pathname, err); return json({ error: 'Something went wrong. Please try again.' }, 500); }
  },
};
