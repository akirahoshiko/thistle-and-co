// n8n endpoints (called with "Authorization: Bearer <AUTOMATION_API_KEY>"), same pattern as Linden Studio.
// The website writes each email; n8n only fetches, sends with Gmail and confirms.
import { Env, Business, json, sameSecret } from './lib';

export function automationOk(req: Request, env: Env): boolean {
  const h = req.headers.get('authorization') || '';
  return h.startsWith('Bearer ') && sameSecret(h.slice(7), env.AUTOMATION_API_KEY);
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const ADMIN = 'https://thistle-and-co-admin.peaceomachunyiejiga.workers.dev';

// Email-safe layout: one centred card, inline styles, a table for rows.
function shell(business: string, title: string, inner: string, foot: string): string {
  return `<!doctype html><html><body style="margin:0;background:#EEF1EA;font-family:Helvetica,Arial,sans-serif;color:#17211A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1EA;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td style="font-size:15px;font-weight:bold;color:#2F4A35;padding-bottom:18px">${esc(business)}</td></tr>
<tr><td style="font-size:22px;line-height:1.3;padding-bottom:16px">${title}</td></tr>
<tr><td>${inner}</td></tr>
<tr><td style="font-size:12px;line-height:1.5;color:#5E6A60;padding-top:20px">${foot}</td></tr>
</table></td></tr></table></body></html>`;
}
const row = (label: string, value: string) =>
  `<tr><td style="width:110px;vertical-align:top;padding:10px 12px 10px 0;border-top:1px solid #E4E9E1;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#3F6147">${label}</td><td style="vertical-align:top;padding:10px 0;border-top:1px solid #E4E9E1;font-size:14px;line-height:1.5">${value}</td></tr>`;
const button = (href: string, text: string) =>
  `<a href="${esc(href)}" style="display:inline-block;margin-top:18px;background:#2F4A35;color:#ffffff;text-decoration:none;font-size:14px;padding:11px 18px;border-radius:10px">${esc(text)}</a>`;

type LeadPayload = {
  lead_id: number; business: string; to: string; kind: 'handoff' | 'booking'; name: string; email: string; summary: string;
  details: Record<string, string>; transcript: { role: string; content: string }[];
};

function leadEmail(p: LeadPayload) {
  const first = (p.name || 'A visitor').split(' ')[0];
  if (p.kind === 'booking') {
    const d = p.details || {};
    const subject = `Booking request: ${d.service} for ${d.dog} (${first})`;
    const rows = [row('Service', esc(d.service)), row('When', esc(d.when)), row('Dog', `${esc(d.dog)}, ${esc(d.size)}`), row('Quoted', esc(d.price)), row('Reply to', `${esc(p.name)}, <a href="mailto:${esc(p.email)}" style="color:#2F4A35">${esc(p.email)}</a>`)].join('');
    const inner = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${button(`mailto:${p.email}?subject=${encodeURIComponent(`Your ${d.service} request`)}`, `Reply to ${first}`)}`;
    return { subject, html: shell(p.business, `${esc(first)} would like to book ${esc(String(d.service).toLowerCase())}.`, inner, 'Check the diary, then reply to confirm or suggest another day. Replying to this email goes straight to them.') };
  }
  const subject = `Question for the team: ${first}`;
  const chat = (p.transcript || []).map(m => `<div style="margin:0 0 6px"><b style="color:${m.role === 'visitor' ? '#17211A' : '#3F6147'}">${m.role === 'visitor' ? esc(first) : 'Assistant'}:</b> ${esc(m.content)}</div>`).join('');
  const rows = [row('Question', esc(p.summary)), row('Reply to', `${esc(p.name)}, <a href="mailto:${esc(p.email)}" style="color:#2F4A35">${esc(p.email)}</a>`), chat ? row('Chat so far', chat) : ''].join('');
  const inner = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${button(`mailto:${p.email}?subject=${encodeURIComponent('Your question for ' + p.business)}`, `Reply to ${first}`)}`;
  return { subject, html: shell(p.business, `${esc(first)} would like a reply by email.`, inner, 'The assistant could not answer this from your information, so it passed it to you. If it comes up often, add an answer in the admin and the assistant will handle it next time.') };
}

// GET /api/automation/events : unsent outbox events, each with a ready-to-send email.
export async function events(req: Request, env: Env): Promise<Response> {
  if (!automationOk(req, env)) return json({ error: 'Not allowed.' }, 401);
  const { results } = await env.DB.prepare('SELECT id, type, payload FROM outbox WHERE sent_at IS NULL ORDER BY id LIMIT 20').all<{ id: number; type: string; payload: string }>();
  const items = results.filter(r => r.type === 'lead.created').map(r => {
    const p = JSON.parse(r.payload) as LeadPayload;
    return { id: r.id, to: p.to, replyTo: p.email, email: leadEmail(p) };
  });
  return json({ items, count: items.length });
}

// POST /api/automation/events/ack  { ids: [..] } : mark events as sent.
export async function ack(req: Request, env: Env): Promise<Response> {
  if (!automationOk(req, env)) return json({ error: 'Not allowed.' }, 401);
  let b: { ids?: unknown };
  try { b = await req.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
  if (!b || typeof b !== 'object') return json({ error: 'Send JSON.' }, 400);
  const ids = (Array.isArray(b.ids) ? b.ids : [b.ids]).map(Number).filter(n => Number.isInteger(n) && n > 0).slice(0, 100);
  if (!ids.length) return json({ error: 'No ids.' }, 400);
  await env.DB.prepare(`UPDATE outbox SET sent_at = datetime('now') WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).run();
  return json({ ok: true, acknowledged: ids.length });
}

// GET /api/automation/summary?business=thistle : last 7 days as one email.
export async function summary(req: Request, env: Env): Promise<Response> {
  if (!automationOk(req, env)) return json({ error: 'Not allowed.' }, 401);
  const id = new URL(req.url).searchParams.get('business') || 'thistle';
  const biz = await env.DB.prepare('SELECT * FROM businesses WHERE id = ?').bind(id).first<Business>();
  if (!biz) return json({ error: 'Unknown business.' }, 404);
  const since = "datetime('now', '-7 days')";
  const [conv, ans, leads, unans, topics] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) n FROM conversations WHERE business_id = ? AND started_at >= ${since}`).bind(id),
    env.DB.prepare(`SELECT SUM(m.answered = 1) answered, SUM(m.answered = 0) forwarded FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.business_id = ? AND m.role = 'assistant' AND m.created_at >= ${since}`).bind(id),
    env.DB.prepare(`SELECT kind, name, summary, created_at FROM leads WHERE business_id = ? AND created_at >= ${since} ORDER BY id DESC LIMIT 20`).bind(id),
    env.DB.prepare(`SELECT question, times_asked FROM unanswered WHERE business_id = ? AND resolved = 0 AND last_asked >= ${since} ORDER BY times_asked DESC, last_asked DESC LIMIT 5`).bind(id),
    env.DB.prepare(`SELECT f.topic, COUNT(*) n FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN faq_entries f ON f.id = json_extract(m.sources, '$[0]') WHERE m.answered = 1 AND c.business_id = ? AND m.created_at >= ${since} GROUP BY f.topic ORDER BY n DESC LIMIT 5`).bind(id),
  ]);
  const n = (r: D1Result, k: string) => Number((r.results[0] as Record<string, unknown>)?.[k] ?? 0);
  const answered = n(ans, 'answered'), forwarded = n(ans, 'forwarded');
  const rate = answered + forwarded ? Math.round((answered / (answered + forwarded)) * 100) : 0;
  const leadRows = leads.results as { kind: string; name: string; summary: string }[];
  const unRows = unans.results as { question: string; times_asked: number }[];
  const topRows = topics.results as { topic: string; n: number }[];
  const stat = (v: string | number, l: string) => `<td style="width:33%;padding:12px;background:#F3F5F1;border-radius:12px;text-align:center"><div style="font-size:24px">${v}</div><div style="font-size:12px;color:#5E6A60">${l}</div></td>`;
  const inner = `<table role="presentation" width="100%" cellpadding="0" cellspacing="6"><tr>${stat(n(conv, 'n'), 'conversations')}${stat(answered + forwarded ? rate + '%' : 'No chats yet', 'answered by the assistant')}${stat(leadRows.length, 'leads and requests')}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">
${row('Most asked', topRows.length ? topRows.map(t => `${esc(t.topic)} (${t.n})`).join(', ') : 'No questions yet')}
${row('Needs an answer', unRows.length ? unRows.map(u => `&ldquo;${esc(u.question)}&rdquo;${u.times_asked > 1 ? ` (asked ${u.times_asked} times)` : ''}`).join('<br>') : 'Nothing waiting. The assistant answered everything it was asked.')}
${row('Leads', leadRows.length ? leadRows.map(l => `${l.kind === 'booking' ? 'Booking' : 'Question'}: ${esc(l.name)}, ${esc(l.summary)}`).join('<br>') : 'No new leads this week.')}
</table>${button(ADMIN, 'Open the admin')}`;
  const subject = `${biz.name}: your week with the assistant`;
  return json({ to: biz.lead_email, email: { subject, html: shell(biz.name, 'Here is how the assistant did over the last 7 days.', inner, 'Sent every Monday morning by your n8n automation.') } });
}
