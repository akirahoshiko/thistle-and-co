// Thistle & Co. assistant Worker.
// Static site files in /public are served by Cloudflare directly; this code handles /api/*.
import { Env, json } from './lib';
import { handleChat } from './chat';
import { reindex, unanswered } from './admin';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;

    try {
      if (p === '/api/health') {
        const row = await env.DB.prepare('SELECT COUNT(*) AS businesses FROM businesses').first<{ businesses: number }>();
        return json({ ok: true, businesses: row?.businesses ?? 0, time: new Date().toISOString() });
      }
      if (p === '/api/chat' && req.method === 'POST') return await handleChat(req, env);
      if (p === '/api/admin/reindex' && req.method === 'POST') return await reindex(req, env);
      if (p === '/api/admin/unanswered' && req.method === 'GET') return await unanswered(req, env);
      if (p.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error('api error', p, err);
      return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
    }

    return env.ASSETS.fetch(req);
  },
};
