// Thistle & Co. assistant Worker.
// Static site files in /public are served by Cloudflare directly; this code handles /api/*.

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB: D1Database;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/api/health') {
      const row = await env.DB.prepare('SELECT COUNT(*) AS businesses FROM businesses').first<{ businesses: number }>();
      return json({ ok: true, businesses: row?.businesses ?? 0, time: new Date().toISOString() });
    }

    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);

    return env.ASSETS.fetch(req);
  },
};
