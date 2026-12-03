// Script-only API on the public Worker (admin key required). The owner's admin is the separate admin Worker.
import { Env, FaqEntry, embed, json, isAdmin } from './lib';

// POST /api/admin/reindex?business=thistle : embed every active FAQ entry and store it in the search index.
export async function reindex(req: Request, env: Env): Promise<Response> {
  if (!isAdmin(req, env)) return json({ error: 'Not allowed.' }, 401);
  const business = new URL(req.url).searchParams.get('business') || '';
  const { results } = await env.DB.prepare('SELECT * FROM faq_entries WHERE business_id = ? AND active = 1 ORDER BY id').bind(business).all<FaqEntry>();
  if (!results.length) return json({ error: 'No FAQ entries for that business.' }, 404);

  let stored = 0;
  for (let i = 0; i < results.length; i += 50) {
    const batch = results.slice(i, i + 50);
    const vectors = await embed(env, batch.map(f => `${f.question}\n${f.answer}`));
    await env.FAQ_INDEX.upsert(batch.map((f, j) => ({
      id: `${business}-${f.id}`,
      values: vectors[j],
      metadata: { business_id: business, faq_id: f.id, topic: f.topic },
    })));
    stored += batch.length;
  }
  return json({ ok: true, business, stored });
}

