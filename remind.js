// وش ينرسل لك ومتى: قبل الموعد باللي اخترته، وبيومه لكل شي تعلّم عليه بنفسك. اللي ينزلون بوقت واحد يجونك بإشعار واحد.
import { between, isDue, parts, progress, num, LOCAL } from './dues.js';
import { fix } from './list.js';
const MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const cnt = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${many}`;
export const days = n => cnt(n, 'يوم', 'يومين', 'أيام', 'يوم'), dates = n => cnt(n, 'موعد واحد', 'موعدين', 'مواعيد', 'موعد');
export const wait = n => n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : n === -1 ? 'أمس' : n > 0 ? `بعد ${days(n)}` : `قبل ${days(-n)}`;
export const money = n => fix(n).toLocaleString('en-US', { minimumFractionDigits: fix(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }), riyal = n => n ? `${money(n)} ريال` : '';
export const pays = (n, x) => x.amount ? cnt(n, 'دفعة وحدة', 'دفعتين', 'دفعات', 'دفعة') : cnt(n, 'مرة وحدة', 'مرتين', 'مرات', 'مرة'), list = (...a) => a.filter(Boolean).join('، ');

const AHEAD = 365, MOST = 150;
export function plan(items, paid, hour, now = Date.now(), zone = LOCAL) {
  const today = zone.today(now), at = new Map(), clock = n => zone.clock(n, hour);
  for (const x of items) { if (isNaN(num(x.first)) || x.before < 0) continue;
    for (const n of between(x, today, today + AHEAD)) { if (!isDue(x, n, today, paid)) continue;
      // اللي ينخصم لحاله وانضاف بعد ما فات وقت تذكيره: يجيك بأقرب وقت باقي قبل الموعد
      let first = x.before; if (x.auto) while (first > 0 && n - first <= num(x.since) && clock(n - first) <= now + 6e4) first--;
      for (const b of new Set(x.auto ? [first] : [first, 0])) { const t = clock(n - b); if (t > now + 6e4) at.set(t, [...at.get(t) ?? [], { x, n, b }]); } } }
  return [...at].sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([t, L]) => ({ at: t, ...words(L.sort((a, b) => a.b - b.b || b.x.amount - a.x.amount), paid) }));
}
function words(L, paid) {
  const same = L.every(o => o.b === L[0].b), N = L.length;
  if (N > 1) return { t: list(same ? `${dates(N)} ${wait(L[0].b)}` : N === 2 ? 'موعدين قريبين' : `${dates(N)} قريبة`, riyal(L.reduce((s, o) => s + o.x.amount, 0))), b: L.slice(0, 5).map(o => [o.x.name, o.x.amount && money(o.x.amount), !same && wait(o.b)].filter(Boolean).join(' ')).join('، ') + (N > 5 ? '…' : ''), n: N };
  const { x, n, b } = L[0], p = parts(n), on = `يوم ${p.d} ${MO[p.m - 1]}`, g = progress(x, n, paid), nth = g && between(x, num(x.first), n).length, rest = g && g.n - nth;
  const say = g && g.n > 1 ? `${x.amount ? 'الدفعة' : 'المرة'} ${nth} من ${g.n}${!rest ? ' وهي الأخيرة' : x.amount ? `، ويبقى بعدها ${riyal(rest * x.amount)}` : ''}.` : x.auto ? `ينخصم ${on}.${b ? ' إذا ما عاد تبيه، ألغه قبل الموعد.' : ''}` : `موعده ${on}. إذا خلصته، علّم عليه.`;
  return { t: x.amount ? `${x.name}، ${riyal(x.amount)} ${wait(b)}` : `${x.name} ${wait(b)}`, b: list(x.type, say), n: 1 };
}
