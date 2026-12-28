// ربط كلود أو أي أداة: الجوال يرفع نسخة مشفّرة من القائمة، ويستلم تعديلات الأداة ويطبقها عنده. الأصل دايم اللي بالجوال
import { boxOf, lock, unlock } from './crypt.js';
import { act } from './list.js';
import { SERVER, send } from './push.js';
export { newToken } from './crypt.js';
export const address = t => `${SERVER}/mcp/${t}`, adder = t => `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('التزاماتي')}&connectorUrl=${encodeURIComponent(address(t))}`;
// L = { t: مفتاح الرابط، ack: آخر تعديل وصل، h: بصمة آخر نسخة مرفوعة }. ترجع أسماء اللي غيّرتها الأداة
export async function exchange(S, L, shot, mark) {
  const id = await boxOf(L.t), names = [];
  for (let i = 0; i < 4; i++) {
    const o = shot(), h = await mark(JSON.stringify(o)), r = await send('/link', { id, ack: L.ack, d: h === L.h ? null : await lock(L.t, o) });
    if (r.gone) { L.h = ''; L.ack = 0; continue; }
    if (!r.ops.length) { L.h = h; L.used = r.used; return names; }
    for (const [n, c] of r.ops) { try { const x = act(S, await unlock(L.t, c)); if (x && !names.includes(x)) names.push(x); } catch { /* تعديل ما ينقرأ: نتخطاه */ } L.ack = Math.max(L.ack, n); } L.h = '';
  }
  throw Error('busy');
}
export const close = async t => send('/unlink', { id: await boxOf(t) });
