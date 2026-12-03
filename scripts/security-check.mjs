// Tries common attacks against the live site and admin. Usage: node scripts/security-check.mjs
// Prints only status codes and short messages, never keys.
import { readFileSync } from 'node:fs';
const KEY = readFileSync(new URL('../PRIVATE-secrets.txt', import.meta.url),'utf8').match(/^ADMIN_TOKEN=(.+)$/m)[1].trim();
const S='https://thistle-and-co.peaceomachunyiejiga.workers.dev', A='https://thistle-and-co-admin.peaceomachunyiejiga.workers.dev';
const j = (o) => JSON.stringify(o);
const t = async (name, url, opt, expect) => { const r = await fetch(url, opt); const b = (await r.text()).slice(0, 90).replace(/\s+/g,' '); console.log(`${expect.includes(r.status)?'PASS':'FAIL'}  ${r.status}  ${name}  → ${b}`); };
const H = { 'content-type': 'application/json' };
await t('chat from an evil website', S+'/api/chat', { method:'POST', headers:{...H, origin:'https://evil.example'}, body:j({business:'thistle',message:'hi'}) }, [403]);
await t('booking from an evil website', S+'/api/booking', { method:'POST', headers:{...H, origin:'https://evil.example'}, body:j({business:'thistle'}) }, [403]);
await t('handoff from an evil website', S+'/api/handoff', { method:'POST', headers:{...H, origin:'https://evil.example'}, body:j({business:'thistle'}) }, [403]);
await t('CORS preflight from evil site', S+'/api/chat', { method:'OPTIONS', headers:{ origin:'https://evil.example', 'access-control-request-method':'POST' } }, [403]);
await t('oversized chat body (100 KB)', S+'/api/chat', { method:'POST', headers:H, body:j({business:'thistle',message:'x'.repeat(100000)}) }, [400]);
await t('chat message 501 chars', S+'/api/chat', { method:'POST', headers:H, body:j({business:'thistle',message:'x'.repeat(501)}) }, [400]);
await t('not JSON', S+'/api/chat', { method:'POST', headers:H, body:'hello' }, [400]);
await t('JSON array instead of object', S+'/api/chat', { method:'POST', headers:H, body:'[1,2]' }, [400]);
await t('unknown business', S+'/api/chat', { method:'POST', headers:H, body:j({business:"thistle' OR 1=1 --",message:'hi'}) }, [404]);
await t('booking with fake service', S+'/api/booking', { method:'POST', headers:H, body:j({business:'thistle',service:'Full day for £1',when:'Mon',size:'small',dog:'Rex',name:'T',email:'t@example.com'}) }, [400]);
await t('booking email with HTML', S+'/api/booking', { method:'POST', headers:H, body:j({business:'thistle',service:'Full day',when:'Mon',size:'small',dog:'Rex',name:'T',email:'"<b>x</b>"@example.com'}) }, [400]);
await t('handoff email with mailto tricks', S+'/api/handoff', { method:'POST', headers:H, body:j({business:'thistle',email:'a@b.com?cc=victim@x.com',question:'hi'}) }, [400]);
await t('automation events, no key', S+'/api/automation/events', {}, [401]);
await t('automation events, wrong key', S+'/api/automation/events', { headers:{authorization:'Bearer wrong'} }, [401]);
await t('public reindex, no key', S+'/api/admin/reindex?business=thistle', { method:'POST' }, [401]);
await t('removed public unanswered endpoint', S+'/api/admin/unanswered?business=thistle', {}, [404]);
await t('admin API, no sign-in', A+'/api/overview', {}, [401]);
await t('admin API, wrong key', A+'/api/overview', { headers:{'x-admin-token':'nope'} }, [401]);
await t('admin API, forged Access token', A+'/api/overview', { headers:{'cf-access-jwt-assertion':'a.b.c'} }, [401]);
await t('admin change from evil site (CSRF)', A+'/api/leads/1', { method:'POST', headers:{...H,'x-admin-token':KEY, origin:'https://evil.example'}, body:j({status:'closed'}) }, [403]);
await t('admin change as text/plain form (CSRF)', A+'/api/leads/1', { method:'POST', headers:{'content-type':'text/plain','x-admin-token':KEY, origin:A}, body:j({status:'closed'}) }, [403]);
await t('admin read with key still works', A+'/api/me', { headers:{'x-admin-token':KEY} }, [200]);
await t('admin path traversal', A+'/api/conversations/..%2f..%2fetc', { headers:{'x-admin-token':KEY} }, [404]);
await t('site 404 page', S+'/does-not-exist', {}, [404]);
await t('secrets file not served', S+'/PRIVATE-secrets.txt', {}, [404]);
await t('source not served', S+'/src/index.ts', {}, [404]);
await t('wrangler config not served', S+'/wrangler.jsonc', {}, [404]);
for (const [n,u] of [['site',S+'/'],['admin',A+'/']]) { const r = await fetch(u); console.log(`headers ${n}: csp-inline-scripts=${/script-src[^;]*unsafe-inline/.test(r.headers.get('content-security-policy')||'')} frame=${r.headers.get('x-frame-options')} nosniff=${r.headers.get('x-content-type-options')} hsts=${r.headers.get('strict-transport-security')?'yes':'no'}`); }
