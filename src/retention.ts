// Daily clean-up, matching the privacy page: chats 30 days, leads 12 months, spam-check counters 1 day.
import { Env } from './lib';

export async function retention(env: Env): Promise<Record<string, number>> {
  const r = await env.DB.batch([
    env.DB.prepare("DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE last_at < datetime('now', '-30 days'))"),
    env.DB.prepare("UPDATE leads SET conversation_id = NULL WHERE conversation_id IN (SELECT id FROM conversations WHERE last_at < datetime('now', '-30 days'))"),
    env.DB.prepare("DELETE FROM conversations WHERE last_at < datetime('now', '-30 days')"),
    env.DB.prepare("DELETE FROM leads WHERE created_at < datetime('now', '-12 months')"),
    env.DB.prepare("DELETE FROM outbox WHERE sent_at IS NOT NULL AND sent_at < datetime('now', '-30 days')"),
    env.DB.prepare("DELETE FROM unanswered WHERE resolved = 1 AND last_asked < datetime('now', '-90 days')"),
    env.DB.prepare(`DELETE FROM rate_limits WHERE window < ${Math.floor(Date.now() / 600_000) - 6}`),
    env.DB.prepare("DELETE FROM usage_daily WHERE day < date('now', '-90 days')"),
  ]);
  const names = ['messages', 'leadLinks', 'conversations', 'leads', 'outbox', 'unanswered', 'rateLimits', 'usage'];
  return Object.fromEntries(r.map((x, i) => [names[i], x.meta.changes ?? 0]));
}
