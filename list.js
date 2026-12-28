// شكل كل عنصر بالقائمة وفحصه. أي شي ينقرأ من الحفظ أو من نسخة يمر من هنا قبل ما ينعرض
import { EVERY, num } from './dues.js';
export const fix = n => Math.round(n * 100) / 100, day = s => num(s) > 10956 && num(s) < 47482 ? s : '';   // التاريخ بين 2000 و2099
const str = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g, ' ').trim().slice(0, n).trim() : '', BEFORE = [-1, 0, 1, 2, 3, 7];
export const before = n => BEFORE.includes(n) ? n : 1;
// النوع يكتبه صاحبه، وauto يعني ينخصم لحاله فما يحتاج علامة، والمبلغ صفر إذا ما له مبلغ
export const item = d => d && typeof d === 'object' && str(d.name, 40) && typeof d.id === 'string' && /^[\w-]{1,40}$/.test(d.id) && +d.amount >= 0 && +d.amount < 1e7 ? { id: d.id, name: str(d.name, 40), type: str(d.type, 24), amount: fix(+d.amount), auto: d.auto === true, every: Object.hasOwn(EVERY, d.every) ? d.every : 'm1', first: day(d.first), last: day(d.last), since: day(d.since), before: before(d.before) } : null;
export function read(o) {
  const items = [], seen = new Set(), paid = {}; for (const d of Array.isArray(o?.items) ? o.items.slice(0, 200) : []) { const x = item(d); if (x && !seen.has(x.id)) { seen.add(x.id); items.push(x); } }
  for (const [k, v] of Object.entries(o?.paid && typeof o.paid === 'object' ? o.paid : {}).slice(0, 5000)) if (/^[\w-]{1,40}\|\d{4,6}$/.test(k) && Number.isInteger(v)) paid[k] = v;
  return { items, paid };
}
// تعديلات الأداة المربوطة. نفس الدالة تطبقها على نسخة السيرفر وعلى الجوال، فتطلع النتيجة وحدة. ترجع اسم العنصر إذا تغير شي
export function act(S, op) {
  const id = op?.x?.id ?? op?.id, i = S.items.findIndex(x => x.id === id), old = S.items[i], k = `${id}|${op?.n}`;
  if (op?.k === 'put') { const x = item(op.x); if (!x || (i < 0 && S.items.length >= 200)) return ''; if (i < 0) S.items.push(x); else S.items[i] = x; return x.name; }
  if (!old) return ''; if (op.k === 'del') { S.items.splice(i, 1); return old.name; }
  if (!Number.isInteger(op.n) || !Number.isInteger(op.at)) return ''; if (op.k === 'pay') S.paid[k] = op.at; else if (op.k === 'unpay') delete S.paid[k]; else return ''; return old.name;
}
