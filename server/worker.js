// سيرفر «التزاماتي» على Cloudflare، وله شغلتين:
// 1) التنبيهات: يستلم من الجوال «متى» مع نص مشفّر، ويرسله بوقته. ما يقدر يقرأ النص، ومفتاحه داخل الجوال.
// 2) كلود، لمن يربطه بس: نسخة من القائمة مشفّرة بمفتاح داخل رابط كلود. الرابط ما ينحفظ هنا، فما تنفتح إلا لحظة ما يطلبها كلود.
import { DurableObject } from 'cloudflare:workers';
import { b64, boxOf, lock, seal, un64, unlock } from '../crypt.js';
import { zone } from '../dues.js';
import { read } from '../list.js';
import { plan } from '../remind.js';
import { GUIDE, TOOLS, run } from './tools.js';
const PAGE = 'https://mansouer-dev.github.io/iltizam/', SITES = new Set(['https://mansouer-dev.github.io']);
const PUSH = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;   // خدمات التنبيه المعروفة بس، عشان ما يصير وسيط لأي موقع
const MOST = 150, LEN = 1200, BIG = 260000, LIST = 120000, AHEAD = 400 * 864e5, LATE = 432e5;
const isBody = s => typeof s === 'string' && s.length > 140 && s.length <= LEN && /^[\w-]+$/.test(s);
// حد لكل عنوان: 40 طلب بالدقيقة. تقريبي لأنه بذاكرة كل نسخة من السيرفر، ويكفي يوقف اللي يزن
const seen = new Map(); let minute = 0;
const slow = ip => { const m = Math.floor(Date.now() / 6e4), n = m === minute && seen.size < 2e4 ? (seen.get(ip) || 0) + 1 : 1; if (n === 1 && (m !== minute || seen.size >= 2e4)) { seen.clear(); minute = m; } seen.set(ip, n); return n > 40; };
export const endpoint = s => { try { const u = new URL(s); return typeof s === 'string' && s.length < 900 && u.protocol === 'https:' && !u.port && !u.username && !u.password && PUSH.test(u.hostname) ? u.href : ''; } catch { return ''; } };

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get('Origin'), say = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': o, vary: 'Origin', 'cache-control': 'no-store' } });
    if (req.method === 'GET' && u.pathname === '/') return Response.redirect(PAGE, 302);
    const bot = /^\/mcp\/([\w-]{43})$/.exec(u.pathname); if (bot) return mcp(req, env, bot[1]);
    if (!SITES.has(o) && !(env.DEV_ORIGIN && o === env.DEV_ORIGIN)) return new Response('Forbidden', { status: 403 });
    const ip = req.headers.get('CF-Connecting-IP'); if (ip && slow(ip)) return say({ error: 'slow' }, 429);
    if (req.method === 'GET' && u.pathname === '/key') return say({ key: await env.KEYS.get(env.KEYS.idFromName('vapid')).open() });
    if (req.method !== 'POST' || !['/plan', '/test', '/stop', '/link', '/unlink'].includes(u.pathname)) return say({ error: 'not found' }, 404);
    if (+(req.headers.get('content-length') || 0) > BIG) return say({ error: 'big' }, 413);
    const text = await req.text(); if (text.length > BIG) return say({ error: 'big' }, 413);
    let d; try { d = JSON.parse(text); } catch { return say({ error: 'json' }, 400); }
    if (u.pathname === '/link' || u.pathname === '/unlink') {
      if (typeof d?.id !== 'string' || !/^[\w-]{43}$/.test(d.id)) return say({ error: 'id' }, 400); const link = env.LINKS.get(env.LINKS.idFromName(d.id), { locationHint: 'me' }); if (u.pathname === '/unlink') { await link.drop(); return say({ ok: true }); }
      if (!(d.d === null || (typeof d.d === 'string' && d.d.length <= LIST && /^[\w-]+$/.test(d.d))) || !Number.isInteger(d.ack) || d.ack < 0) return say({ error: 'list' }, 400); return say(await link.sync(d.d, d.ack));
    }
    const e = endpoint(d?.e); if (!e) return say({ error: 'endpoint' }, 400);
    const box = env.BOXES.get(env.BOXES.idFromName(e), { locationHint: 'me' }), now = Date.now();
    if (u.pathname === '/stop') { await box.stop(); return say({ ok: true }); }
    if (u.pathname === '/test') { if (!isBody(d.m)) return say({ error: 'body' }, 400); const s = await box.test(e, d.m); return s === 'soon' ? say({ error: 'soon' }, 429) : s >= 200 && s < 300 ? say({ ok: true }) : say({ error: 'push', status: s }, 502); }
    if (!Array.isArray(d.m) || d.m.length > MOST || !d.m.every(m => Array.isArray(m) && Number.isFinite(m[0]) && m[0] > now - LATE && m[0] < now + AHEAD && isBody(m[1]))) return say({ error: 'plan' }, 400);
    return say({ ok: true, n: await box.plan(e, d.m.map(m => [Math.round(m[0]), m[1]]).sort((a, b) => a[0] - b[0])) });
  }
};

// كلود يكلم هالعنوان ببروتوكول MCP (Streamable HTTP بدون جلسات): كل طلب رد JSON واحد
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], INFO = { name: 'iltizam', title: 'التزاماتي', version: '1.0.0', websiteUrl: PAGE, icons: [{ src: PAGE + 'icon-192.png', mimeType: 'image/png', sizes: ['192x192'] }] };
async function mcp(req, env, t) {
  const head = { 'content-type': 'application/json', 'cache-control': 'no-store' }, out = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head }), fault = (id, code, message, status) => out({ jsonrpc: '2.0', id, error: { code, message } }, status);
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST', 'cache-control': 'no-store' } });
  const text = await req.text(); if (text.length > 65536) return fault(null, -32600, 'Too large', 413); let q; try { q = JSON.parse(text); } catch { return fault(null, -32700, 'Parse error', 400); }
  if (!q || typeof q !== 'object' || Array.isArray(q) || q.jsonrpc !== '2.0') return fault(null, -32600, 'Invalid request', 400); if (q.id === undefined || typeof q.method !== 'string') return new Response(null, { status: 202 });
  if (typeof q.id !== 'string' && typeof q.id !== 'number') return fault(null, -32600, 'Invalid request', 400);
  const ok = result => out({ jsonrpc: '2.0', id: q.id, result }), link = env.LINKS.get(env.LINKS.idFromName(await boxOf(t)), { locationHint: 'me' });
  if (q.method === 'initialize') return await link.alive() ? ok({ protocolVersion: VERSIONS.includes(q.params?.protocolVersion) ? q.params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: INFO, instructions: GUIDE }) : fault(q.id, -32001, 'This link was closed in the app', 404);
  if (q.method === 'ping') return ok({}); if (q.method === 'tools/list') return ok({ tools: TOOLS });
  if (q.method !== 'tools/call') return fault(q.id, -32601, 'Method not found'); if (!TOOLS.some(x => x.name === q.params?.name)) return fault(q.id, -32602, 'Unknown tool');
  const r = await link.call(t, q.params.name, q.params.arguments ?? {}); return ok({ content: [{ type: 'text', text: r.text }], isError: !!r.error });
}

// رابط كلود لكل جوال. التطبيق هو الأصل: يستلم تعديلات كلود بالترتيب، وإذا وصلته كلها يرفع نسخته الجديدة
export class Link extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.turn = Promise.resolve(); this.hits = [0, 0]; }
  one(f) { const p = this.turn.then(f, f); this.turn = p.catch(() => {}); return p; }   // طلب بعد طلب، عشان ما يضيع تعديل
  async alive() { return !!await this.ctx.storage.get('at'); }
  async drop() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  sync(d, ack) { return this.one(async () => {
    const s = this.ctx.storage, g = await s.get(['at', 'ops', 'used']), ops = (g.get('ops') || []).filter(o => o[0] > ack), used = g.get('used') || 0, now = Date.now();
    if (ops.length) return { ops, used }; if (!g.get('at') && !d) return { gone: true };
    if (d) await s.put({ d, ops: [], at: now }); if (d || now - g.get('at') > 864e5) { if (!d) await s.put('at', now); await s.setAlarm(now + (used ? 400 : 14) * 864e5); } return { ops: [], used };
  }); }
  // رابط ما استخدمه كلود خلال أسبوعين، أو تطبيق ما انفتح من سنة: ينمسح
  async alarm() { await this.drop(); }
  call(t, name, args) { return this.one(async () => {
    const s = this.ctx.storage, now = Date.now(), m = Math.floor(now / 6e4); this.hits = this.hits[0] === m ? [m, this.hits[1] + 1] : [m, 1]; if (this.hits[1] > 60) return { text: 'طلبات كثيرة. جرب بعد دقيقة.', error: true };
    const g = await s.get(['d', 'ops', 'n', 'used']); if (!g.get('d')) return { text: 'الرابط مقفول. من التطبيق: «خل كلود يدخلها»، وانسخ رابط جديد.', error: true };
    let S; try { const o = await unlock(t, g.get('d')); S = { ...read(o), hour: Number.isInteger(o.hour) && o.hour >= 0 && o.hour < 24 ? o.hour : 10, tz: o.tz, sub: o.sub && endpoint(o.sub.e) ? o.sub : null }; } catch { return { text: 'ما قدرنا نفتح القائمة. افتح التطبيق مرة وجرب ثانية.', error: true }; }
    let Z; try { Z = zone(S.tz); } catch { Z = zone('Asia/Riyadh'); } const ops = g.get('ops') || []; if (ops.length > 300) return { text: 'فيه تعديلات كثيرة تنتظر. افتح التطبيق أول عشان يستلمها.', error: true };
    const r = run(name, args, S, Z.today(now)); if (!g.get('used')) await s.setAlarm(now + 400 * 864e5);
    if (r.ops.length) { let n = g.get('n') || 0; for (const op of r.ops) ops.push([++n, await lock(t, op)]); await s.put({ d: await lock(t, { ...S }), ops, n, used: now }); if (S.sub) await this.remind(S, now, Z); } else await s.put('used', now);
    return { text: r.text, error: !!r.error };
  }); }
  // التنبيهات تتجدول على طول، بدون ما ينتظر التطبيق ينفتح
  async remind(S, now, Z) {
    const e = endpoint(S.sub.e), [p, a] = [S.sub.p, S.sub.a].map(String);
    try { const m = await Promise.all(plan(S.items, S.paid, S.hour, now, Z).map(async x => [x.at, await seal(un64(p), un64(a), JSON.stringify({ t: x.t, b: x.b, n: x.n }))])); await this.env.BOXES.get(this.env.BOXES.idFromName(e), { locationHint: 'me' }).plan(e, m); } catch { /* مفتاح الجوال تغير: التطبيق يرسل خطته أول ما ينفتح */ }
  }
}

// لكل جوال صندوق لحاله، وينمسح إذا خلصت رسائله أو قفل التنبيه
export class Box extends DurableObject {
  async plan(e, m) { const s = this.ctx.storage; if (!m.length) { await this.stop(); return 0; } await s.put({ e, m, i: 0, tries: 0 }); await s.setAlarm(m[0][0]); return m.length; }
  async stop() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async test(e, body) { const now = Date.now(); if (now - (this.last || 0) < 8000) return 'soon'; this.last = now; return this.push(e, body); }
  async alarm() {
    const s = this.ctx.storage, g = await s.get(['e', 'm', 'i', 'tries']), e = g.get('e'), m = g.get('m') || []; let i = g.get('i') || 0, tries = g.get('tries') || 0; const now = Date.now(); if (!e) return;
    for (; i < m.length && m[i][0] <= now + 5000; i++, tries = 0) {
      if (now - m[i][0] > LATE) continue;                                                      // فات وقته بأكثر من نص يوم
      const r = await this.push(e, m[i][1]); if (r === 404 || r === 410) return this.stop();   // شال التطبيق أو قفل التنبيه
      if ((!r || r === 429 || r >= 500) && tries < 6) { await s.put({ i, tries: tries + 1 }); return s.setAlarm(now + 6e4 * 2 ** tries); }
    }
    if (i >= m.length) return s.deleteAll(); await s.put({ i, tries: 0 }); await s.setAlarm(m[i][0]);
  }
  async push(e, body) {
    const { t, k } = await this.env.KEYS.get(this.env.KEYS.idFromName('vapid')).token(new URL(e).origin);
    try { return (await fetch(e, { method: 'POST', headers: { TTL: '43200', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${t}, k=${k}` }, body: un64(body) })).status; } catch { return 0; }
  }
}

// مفتاح السيرفر عند خدمات التنبيه (VAPID): ينولد لحاله أول مرة ويبقى محفوظ هنا، فما فيه مفتاح ينكتب بالكود ولا بالإعدادات
export class Keys extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.old = new Map();
    ctx.blockConcurrencyWhile(async () => {
      const alg = { name: 'ECDSA', namedCurve: 'P-256' }; let j = await ctx.storage.get('jwk'); if (!j) { const kp = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']); j = await crypto.subtle.exportKey('jwk', kp.privateKey); await ctx.storage.put('jwk', j); }
      this.key = await crypto.subtle.importKey('jwk', j, alg, false, ['sign']); this.pub = b64(Uint8Array.from([4, ...un64(j.x), ...un64(j.y)]));
    });
  }
  open() { return this.pub; }
  async token(aud) {
    const now = Math.floor(Date.now() / 1000), c = this.old.get(aud); if (c && c.exp - now > 7200) return { t: c.t, k: this.pub };
    const exp = now + 43200, part = o => b64(new TextEncoder().encode(JSON.stringify(o))), head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp, sub: PAGE })}`;
    const t = `${head}.${b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.key, new TextEncoder().encode(head))))}`; this.old.set(aud, { t, exp }); return { t, k: this.pub };
  }
}
