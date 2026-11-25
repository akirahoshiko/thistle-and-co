// Thistle & Co. assistant Worker.
// Static files in /public (the site and widget.js) are served by Cloudflare; this code handles /api/*.
import { Env, json } from './lib';
import { handleChat } from './chat';
import { reindex, unanswered } from './admin';
import { widgetConfig, handoff, booking } from './leads';
import { events, ack, summary } from './automation';
import { retention } from './retention';

// Other sites may call the public API only if a business has listed them in allowed_origins.
async function allowedOrigin(req: Request, env: Env): Promise<string | null> {
  const origin = req.headers.get('origin');
  if (!origin || origin === new URL(req.url).origin) return null;
  const row = await env.DB.prepare("SELECT 1 AS ok FROM businesses, json_each(businesses.allowed_origins) WHERE json_each.value = ? LIMIT 1").bind(origin).first();
  return row ? origin : null;
}

function withCors(res: Response, origin: string | null): Response {
  if (!origin) return res;
  const r = new Response(res.body, res);
  r.headers.set('access-control-allow-origin', origin);
  r.headers.set('vary', 'origin');
  return r;
}

export default {
  // Runs daily (see triggers in wrangler.jsonc).
  async scheduled(_c: ScheduledController, env: Env): Promise<void> {
    console.log('retention', JSON.stringify(await retention(env)));
  },

  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);

    const cors = await allowedOrigin(req, env);
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: cors ? 204 : 403,
        headers: cors ? { 'access-control-allow-origin': cors, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } : {},
      });
    }

    try {
      let res: Response;
      if (p === '/api/health') {
        const row = await env.DB.prepare('SELECT COUNT(*) AS businesses FROM businesses').first<{ businesses: number }>();
        res = json({ ok: true, businesses: row?.businesses ?? 0, time: new Date().toISOString() });
      } else if (p === '/api/widget-config' && req.method === 'GET') res = await widgetConfig(req, env);
      else if (p === '/api/chat' && req.method === 'POST') res = await handleChat(req, env);
      else if (p === '/api/handoff' && req.method === 'POST') res = await handoff(req, env);
      else if (p === '/api/booking' && req.method === 'POST') res = await booking(req, env);
      else if (p === '/api/automation/events' && req.method === 'GET') res = await events(req, env);
      else if (p === '/api/automation/events/ack' && req.method === 'POST') res = await ack(req, env);
      else if (p === '/api/automation/summary' && req.method === 'GET') res = await summary(req, env);
      else if (p === '/api/admin/reindex' && req.method === 'POST') res = await reindex(req, env);
      else if (p === '/api/admin/unanswered' && req.method === 'GET') res = await unanswered(req, env);
      else res = json({ error: 'Not found' }, 404);
      return withCors(res, cors);
    } catch (err) {
      console.error('api error', p, err);
      return withCors(json({ error: 'Something went wrong on our side. Please try again.' }, 500), cors);
    }
  },
};
