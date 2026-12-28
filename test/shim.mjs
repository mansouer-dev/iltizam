// يشغّل السيرفر نفسه داخل Node: كائنات بتخزين ومنبّه، وساعة نقدر نقدّمها
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
export async function boot({ devOrigin } = {}) {
  const src = readFileSync(new URL('../server/worker.js', import.meta.url), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }')
    .replaceAll("from '../", `from '${new URL('../', import.meta.url)}`).replaceAll("from './", `from '${new URL('../server/', import.meta.url)}`);
  const f = join(mkdtempSync(join(tmpdir(), 'w-')), 'worker.mjs'); writeFileSync(f, src); const W = await import(pathToFileURL(f)); const env = { DEV_ORIGIN: devOrigin }, all = [], writes = { n: 0 };
  const space = C => { const M = new Map(); return { idFromName: n => n, get(n) { let o = M.get(n); if (!o) { const D = new Map(), c = structuredClone; o = { name: n, D, alarm: null, block: Promise.resolve() };
    const storage = { async get(k) { if (Array.isArray(k)) return new Map(k.filter(x => D.has(x)).map(x => [x, c(D.get(x))])); return c(D.get(k)); }, async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) { D.set(a, c(b)); writes.n++; } else { D.set(k, c(v)); writes.n++; } }, async deleteAll() { D.clear(); }, async setAlarm(t) { o.alarm = t; }, async deleteAlarm() { o.alarm = null; } };
    o.it = new C({ storage, blockConcurrencyWhile: f => { o.block = f(); } }, env); M.set(n, o); all.push(o); }
    return new Proxy({}, { get: (_, k) => k === 'then' ? undefined : async (...a) => { await o.block; return o.it[k](...a); } }); }, M }; };
  env.BOXES = space(W.Box); env.KEYS = space(W.Keys); env.LINKS = space(W.Link); env.CALS = space(W.Cal);
  // يشغّل كل منبّه حان وقته
  const run = async now => { for (const o of all) while (o.alarm !== null && o.alarm <= now) { o.alarm = null; await o.it.alarm(); } };
  return { fetch: r => W.default.fetch(r, env), env, all, run, writes, endpoint: W.endpoint };
}
