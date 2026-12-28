// سيرفر تنبيهات «التزاماتي» على Cloudflare: يستلم من الجوال «متى» مع نص مشفّر، ويرسله بوقته.
// ما يقدر يقرأ النص: مفتاحه داخل الجوال. وما عنده اسم ولا مبلغ ولا حساب.
import { DurableObject } from 'cloudflare:workers';
const PAGE = 'https://mansouer-dev.github.io/iltizam/', SITES = new Set(['https://mansouer-dev.github.io']);
const PUSH = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;   // خدمات التنبيه المعروفة بس، عشان ما يصير وسيط لأي موقع
const MOST = 150, LEN = 1200, BIG = 260000, AHEAD = 400 * 864e5, LATE = 432e5;
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const isBody = s => typeof s === 'string' && s.length > 140 && s.length <= LEN && /^[\w-]+$/.test(s);
// حد لكل عنوان: 40 طلب بالدقيقة. تقريبي لأنه بذاكرة كل نسخة من السيرفر، ويكفي يوقف اللي يزن
const seen = new Map(); let minute = 0;
const slow = ip => { const m = Math.floor(Date.now() / 6e4), n = m === minute && seen.size < 2e4 ? (seen.get(ip) || 0) + 1 : 1; if (n === 1 && (m !== minute || seen.size >= 2e4)) { seen.clear(); minute = m; } seen.set(ip, n); return n > 40; };
export const endpoint = s => { try { const u = new URL(s); return typeof s === 'string' && s.length < 900 && u.protocol === 'https:' && !u.port && !u.username && !u.password && PUSH.test(u.hostname) ? u.href : ''; } catch { return ''; } };

export default {
  async fetch(req, env) {
    const u = new URL(req.url), o = req.headers.get('Origin'), say = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': o, vary: 'Origin', 'cache-control': 'no-store' } });
    if (req.method === 'GET' && u.pathname === '/') return Response.redirect(PAGE, 302);
    if (!SITES.has(o) && !(env.DEV_ORIGIN && o === env.DEV_ORIGIN)) return new Response('Forbidden', { status: 403 });
    const ip = req.headers.get('CF-Connecting-IP'); if (ip && slow(ip)) return say({ error: 'slow' }, 429);
    if (req.method === 'GET' && u.pathname === '/key') return say({ key: await env.KEYS.get(env.KEYS.idFromName('vapid')).open() });
    if (req.method !== 'POST' || !['/plan', '/test', '/stop'].includes(u.pathname)) return say({ error: 'not found' }, 404);
    if (+(req.headers.get('content-length') || 0) > BIG) return say({ error: 'big' }, 413);
    const text = await req.text(); if (text.length > BIG) return say({ error: 'big' }, 413);
    let d; try { d = JSON.parse(text); } catch { return say({ error: 'json' }, 400); }
    const e = endpoint(d?.e); if (!e) return say({ error: 'endpoint' }, 400);
    const box = env.BOXES.get(env.BOXES.idFromName(e), { locationHint: 'me' }), now = Date.now();
    if (u.pathname === '/stop') { await box.stop(); return say({ ok: true }); }
    if (u.pathname === '/test') { if (!isBody(d.m)) return say({ error: 'body' }, 400); const s = await box.test(e, d.m); return s === 'soon' ? say({ error: 'soon' }, 429) : s >= 200 && s < 300 ? say({ ok: true }) : say({ error: 'push', status: s }, 502); }
    if (!Array.isArray(d.m) || d.m.length > MOST || !d.m.every(m => Array.isArray(m) && Number.isFinite(m[0]) && m[0] > now - LATE && m[0] < now + AHEAD && isBody(m[1]))) return say({ error: 'plan' }, 400);
    return say({ ok: true, n: await box.plan(e, d.m.map(m => [Math.round(m[0]), m[1]]).sort((a, b) => a[0] - b[0])) });
  }
};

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
    const t = `${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.key, new TextEncoder().encode(head)))}`; this.old.set(aud, { t, exp }); return { t, k: this.pub };
  }
}
