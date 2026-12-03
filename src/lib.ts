// Shared helpers: types, responses, hashing, AI calls and the number check.

export interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB: D1Database;
  AI: Ai;
  FAQ_INDEX: VectorizeIndex;
  ADMIN_TOKEN: string;
  AUTOMATION_API_KEY: string;
}

export interface Business { id: string; name: string; lead_email: string; allowed_origins: string; settings: string }
export interface FaqEntry { id: number; business_id: string; topic: string; question: string; answer: string }

export const EMBED_MODEL = '@cf/baai/bge-base-en-v1.5';
export const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: ';
export const MODELS = {
  main: '@cf/google/gemma-4-26b-a4b-it',
  backup: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
} as const;

export const LIMITS = {
  maxMessageChars: 500,
  perVisitorPer10Min: 20,
  perBusinessPerDay: 400, // keeps us inside the Workers AI free allocation
  leadsPerBusinessPerDay: 40, // booking requests + hand-offs; stops anyone flooding the owner's inbox
  minMatchScore: 0.62,    // below this, no FAQ entry is close enough: forward to the team
  topK: 4,
};

export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra } });

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Compares secrets in constant time, so response timing gives nothing away.
export function sameSecret(given: string | null, secret: string | undefined): boolean {
  if (!given || !secret) return false;
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(secret);
  if (a.byteLength !== b.byteLength) return false;
  return (crypto.subtle as unknown as { timingSafeEqual(a: ArrayBufferView, b: ArrayBufferView): boolean }).timingSafeEqual(a, b);
}

export function isAdmin(req: Request, env: Env): boolean {
  return sameSecret(req.headers.get('x-admin-token'), env.ADMIN_TOKEN);
}

// Reads a JSON body of at most `max` bytes. Returns null for anything else (too big, not JSON, not an object).
export async function readJson(req: Request, max = 8192): Promise<Record<string, unknown> | null> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > max) return null;
  let text: string;
  try { text = await req.text(); } catch { return null; }
  if (text.length > max) return null;
  try { const v = JSON.parse(text); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

// Plain addresses only: letters, digits and . _ % + - before the @, a normal domain after it.
export const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

// Browsers say where a request came from. Requests from other websites are refused.
export function originAllowed(req: Request, allowedJson: string): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // scripts and server-to-server calls send no Origin; they still face every other limit
  if (origin === new URL(req.url).origin) return true;
  try { return (JSON.parse(allowedJson || '[]') as string[]).includes(origin); } catch { return false; }
}

export async function embed(env: Env, texts: string[]): Promise<number[][]> {
  const out = (await env.AI.run(EMBED_MODEL, { text: texts })) as { data: number[][] };
  return out.data;
}

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

// Workers AI models answer in two shapes: { response } (Llama) or OpenAI-style { choices } (Gemma).
export async function generate(env: Env, model: string, messages: Msg[]): Promise<string> {
  // Thinking is switched off: short factual answers don't need it, and it would use up the token budget.
  const r = (await env.AI.run(model as never, { messages, max_tokens: 300, temperature: 0, chat_template_kwargs: { enable_thinking: false } } as never)) as {
    response?: string; choices?: { message?: { content?: string | null } }[];
  };
  return (r.response ?? r.choices?.[0]?.message?.content ?? '').trim();
}

// Every number in the answer (prices, times, weights, counts) must appear in the facts it was based on.
const NUM = /\d+(?:[.:]\d+)?/g;
const norm = (n: string) => n.replace(':', '.').replace(/^0+(?=\d)/, '');
export function numbersCheck(answer: string, facts: string): { ok: boolean; unknown: string[] } {
  const known = new Set((facts.match(NUM) || []).map(norm));
  const unknown = (answer.match(NUM) || []).map(norm).filter(n => !known.has(n));
  return { ok: unknown.length === 0, unknown: [...new Set(unknown)] };
}

// Plain-text answers only: strip markdown and swap dashes used as punctuation for commas.
export function tidy(text: string): string {
  return text
    .replace(/\*\*?|__|`|^#+\s*/gm, '')
    .replace(/\s+[—–]\s+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
