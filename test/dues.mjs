// يقارن حساب المواعيد بحساب ثاني مستقل يمشي يوم يوم، على كل التكرارات وسنين فيها كبيسة
import assert from 'node:assert'; import * as D from '../dues.js';
const iso = n => D.iso(n), len = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const slow = (x, from, to) => { // هل اليوم موعد؟ بالتعريف نفسه بدون معادلات
  const [fy, fm, fd] = x.first.split('-').map(Number), a = Date.UTC(fy, fm - 1, fd) / 864e5, L = [];
  for (let n = Math.max(from, a); n <= to; n++) { const d = new Date(n * 864e5), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, q = d.getUTCDate(), months = (y - fy) * 12 + m - fm; if (x.last && iso(n) > x.last) break;
    const k = { m1: 1, m2: 2, m3: 3, m6: 6, y1: 12 }[x.every], ok = x.every === 'once' ? n === a : x.every === 'w1' ? (n - a) % 7 === 0 : x.every === 'w2' ? (n - a) % 14 === 0 : months % k === 0 && q === Math.min(fd, len(y, m)); if (ok) L.push(n); }
  return L; };
let c = 0; const firsts = ['2026-01-31', '2026-12-28', '2024-02-29', '2027-02-28', '2026-03-30', '2026-05-15', '2027-12-31', '2026-10-01'];
for (const first of firsts) for (const every of Object.keys(D.EVERY)) for (const last of ['', '2027-06-30', '2026-12-31', '2028-02-29']) { const x = { first, every, last };
  for (const from of ['2026-01-01', '2026-02-28', '2026-12-28', '2027-02-27', '2027-12-31', '2028-02-28']) { const a = D.num(from), b = a + 420, want = slow(x, a, b), got = D.between(x, a, b); assert.deepStrictEqual(got, want, JSON.stringify({ x, from, got: got.map(iso), want: want.map(iso) })); assert.strictEqual(D.next(x, a), want[0] ?? (slow(x, a, a + 2000)[0]), JSON.stringify({ x, from })); c++; } }
assert.deepStrictEqual(D.between({ first: '2027-01-31', every: 'm1' }, D.num('2027-01-01'), D.num('2027-05-31')).map(iso), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
assert.strictEqual(D.lastOf('2027-01-31', 'm1', 14), '2028-02-29'); assert.strictEqual(D.lastOf('2026-12-28', 'm1', 1), '2026-12-28'); assert.strictEqual(D.lastOf('', 'm1', 3), ''); assert.strictEqual(D.lastOf('2026-12-28', 'once', 3), '');
for (const bad of ['', null, undefined, '2026-02-30', '2026-13-01', 'x', 5, '2026-1-1']) { assert(isNaN(D.num(bad)), String(bad)); assert.strictEqual(D.next({ first: bad, every: 'm1' }, 20000), undefined); assert.deepStrictEqual(D.between({ first: bad, every: 'm1' }, 20000, 20400), []); }
console.log('المواعيد تطابق الحساب المستقل:', c, 'حالة');
// ————— المدفوع والباقي
const T = D.num('2026-12-28'), P = {};
const four = { id: 't', auto: false, every: 'm1', first: '2026-12-28', last: D.lastOf('2026-12-28', 'm1', 4), since: '2026-12-29', amount: 125 };   // أربع دفعات، والأولى قبل ما تنحسب عليه
assert.strictEqual(four.last, '2027-03-28'); assert.deepStrictEqual(D.progress(four, T, P), { n: 4, paid: 1, left: 3, end: D.num('2027-03-28') }); assert.strictEqual(D.iso(D.current(four, T, P).day), '2027-01-28');
const F = D.num('2027-01-30'); assert.strictEqual(D.current(four, F, P).wait, -2); assert.deepStrictEqual(D.progress(four, F, P).left, 3);                       // متأخر يومين ولسه باقي ثلاث
const Q = { [D.key(four, D.num('2027-01-28'))]: F }; assert.strictEqual(D.current(four, F, Q).done, true); assert.strictEqual(D.progress(four, F, Q).left, 2); assert.strictEqual(D.iso(D.current(four, F + 1, Q).day), '2027-02-28');   // يبقى معلّم لين بكرة
assert.strictEqual(D.progress(four, D.num('2027-02-05'), P).left, 2); assert.strictEqual(D.current(four, D.num('2027-04-10'), P), null); assert.strictEqual(D.progress(four, D.num('2027-04-10'), P).left, 0);                        // بعد أسبوع نعتبرها خلصت
const net = { id: 'n', auto: true, every: 'm1', first: '2026-12-05', last: '', since: '2026-12-28' }; assert.strictEqual(D.iso(D.current(net, T, P).day), '2027-01-05'); assert.strictEqual(D.progress(net, T, P), null); assert.strictEqual(D.isDue(net, D.num('2026-12-05'), T, P), false);
const phone = { id: 'p', auto: false, every: 'm1', first: '2026-12-25', last: '', since: '2026-12-28' }; assert.strictEqual(D.iso(D.current(phone, T, P).day), '2027-01-25');   // انضاف بعد موعده: ما ينحسب متأخر
assert.strictEqual(D.current({ ...phone, since: '2026-12-01' }, T, P).wait, -3);
console.log('المدفوع والباقي تمام');
// ————— الساعة بمنطقة زمنية محددة (للسيرفر) تطابق ساعة الجوال، حتى مع التوقيت الصيفي
for (const tz of ['Asia/Riyadh', 'Europe/London', 'America/New_York', 'Asia/Kolkata', 'Africa/Cairo', 'Australia/Sydney']) { process.env.TZ = tz; const z = D.zone(tz); for (let n = D.num('2026-12-20'); n < D.num('2026-12-20') + 400; n++) for (const h of [6, 10, 22]) { const t = D.LOCAL.clock(n, h); assert.strictEqual(z.clock(n, h), t, `${tz} ${D.iso(n)} ${h}`); assert.strictEqual(z.today(t), n); assert.strictEqual(z.today(t), D.LOCAL.today(t)); } }
console.log('المناطق الزمنية تمام');
