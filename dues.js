// حساب المواعيد. اليوم هنا رقم صحيح (عدد الأيام من 1970)، فما تأثر عليه الساعات ولا المناطق الزمنية.
export const at = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;                                   // الشهر من 1 إلى 12، والزايد ينتقل للي بعده
export const parts = n => { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; };
export const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const num = s => { const t = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s ?? ''); if (!t) return NaN; const n = at(+t[1], +t[2], +t[3]); return iso(n) === s ? n : NaN; };
export const here = (d = new Date()) => at(d.getFullYear(), d.getMonth() + 1, d.getDate());      // يومك بتوقيت جوالك

const STEP = { w1: [7, 0], w2: [14, 0], m1: [0, 1], m2: [0, 2], m3: [0, 3], m6: [0, 6], y1: [0, 12], once: [0, 0] };   // [أيام، شهور]
export const EVERY = { m1: 'كل شهر', w2: 'كل أسبوعين', w1: 'كل أسبوع', m2: 'كل شهرين', m3: 'كل 3 شهور', m6: 'كل 6 شهور', y1: 'كل سنة', once: 'مرة وحدة' };
export const TIMES = { w1: 52, w2: 26, m1: 12, m2: 6, m3: 4, m6: 2, y1: 1, once: 0 };             // كم مرة بالسنة
export const LATE = 7;                                                                            // اللي تدفعه بنفسك يبقى متأخر أسبوع، وبعدها نعتبره خلص

// يوم 31 ينزل لآخر يوم بالشهر القصير، ويرجع 31 باللي بعده لأن الحساب دايم من أول موعد
const add = (p, k) => { const i = p.y * 12 + p.m - 1 + k, y = Math.floor(i / 12), m = i - y * 12 + 1; return at(y, m, Math.min(p.d, parts(at(y, m + 1, 0)).d)); };
// أقرب موعد من يوم from أو بعده، أو undefined إذا ما بقى شي
export function next(x, from) {
  const a = num(x.first), z = num(x.last), [days, months] = STEP[x.every] ?? STEP.m1; let n = a;
  if (!(a >= from)) {
    if (isNaN(a) || (!days && !months)) return undefined;
    if (days) n = a + Math.ceil((from - a) / days) * days;
    else { const p = parts(a), q = parts(from), k = Math.floor(((q.y - p.y) * 12 + q.m - p.m) / months) * months; n = add(p, k); if (n < from) n = add(p, k + months); }
  }
  return n > z ? undefined : n;
}
export const between = (x, from, to) => { const L = []; for (let n = next(x, from); n <= to; n = next(x, n + 1)) L.push(n); return L; };
// تاريخ آخر دفعة إذا العدد معروف، من أول موعد أو من يوم from. الحساب دايم على يوم أول موعد عشان يوم 31 ما يضيع
export const lastOf = (first, every, count, from = num(first)) => { let n = next({ first, every }, from); for (let i = 1; i < count && n !== undefined; i++) n = next({ first, every }, n + 1); return n === undefined || isNaN(n) ? '' : iso(n); };

// الساعة والتاريخ بوقت الجوال نفسه، أو بمنطقة زمنية محددة إذا الحساب بالسيرفر
export const LOCAL = { today: t => here(new Date(t)), clock: (n, h) => { const p = parts(n); return new Date(p.y, p.m - 1, p.d, h).getTime(); } };
export const zone = tz => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }), off = t => { const p = {}; for (const x of f.formatToParts(t)) p[x.type] = +x.value; return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4; };
  return { today: t => Math.floor((t + off(t)) / 864e5), clock: (n, h) => { const u = n * 864e5 + h * 36e5, t = u - off(u); return u - off(t); } };
};

// ————— وش دفعت ووش باقي. paid فيه «العنصر|اليوم» لكل دفعة علّمت عليها، وقيمتها يوم التعليم
export const key = (x, n) => `${x.id}|${n}`;
export const opens = (x, today) => x.auto ? today : Math.min(today + 1, Math.max(today - LATE, num(x.since) || 0));   // قبل هاليوم كله محسوب مدفوع
export const isDue = (x, n, today, paid) => n >= opens(x, today) && paid[key(x, n)] === undefined;
// الدفعة اللي عليها الدور. اللي علّمت عليها اليوم تبقى مكانها لين بكرة عشان تقدر ترجع عنها
export function current(x, today, paid) { let n = next(x, opens(x, today)); while (n !== undefined && paid[key(x, n)] < today) n = next(x, n + 1); return n === undefined ? null : { day: n, wait: n - today, done: paid[key(x, n)] !== undefined }; }
// أقرب دفعة ما اندفعت
export const ahead = (x, today, paid) => { let n = next(x, opens(x, today)); while (n !== undefined && !x.auto && paid[key(x, n)] !== undefined) n = next(x, n + 1); return n; };
// اللي له نهاية (تقسيط أو قسط): كم دفعة، وكم اندفع، وكم باقي
export function progress(x, today, paid) { const a = num(x.first), z = num(x.last); if (isNaN(a) || isNaN(z)) return null; const all = between(x, a, z), left = all.filter(n => isDue(x, n, today, paid)); return { n: all.length, paid: all.length - left.length, left: left.length, end: z }; }
