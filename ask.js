// يحوّل كلام أي أداة ذكاء (JSON بأسماء واضحة) لعنصر بالقائمة، ويرفض الغلط. نفس الفحص للموصل بالسيرفر وللرد الملصوق بالجوال
import { ahead, iso, lastOf, progress } from './dues.js';
import { day, item } from './list.js';
export const REPEAT = { monthly: 'm1', every_2_weeks: 'w2', weekly: 'w1', every_2_months: 'm2', every_3_months: 'm3', every_6_months: 'm6', yearly: 'y1', once: 'once' };
const text = s => typeof s === 'string' ? s.trim() : '';
// روابط وأرقام حسابات ما لها مكان بالقائمة: تحمي من نص مدسوس يبي يوديك لمكان أو يخليك تحوّل
const shady = s => /https?:|www\.|\b[\w-]+\.(com|net|org|info|me|io|co|app|link|xyz|top|shop|site|online|ly|gl|sa)\b/i.test(s) || /\d{12,}/.test(s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[\s-]/g, ''));
export function shape(a, old, S, T, newId) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return 'البيانات مو صحيحة'; const w = {};
  if (a.name !== undefined || !old) { w.name = text(a.name); if (!w.name) return 'الاسم ناقص'; if (w.name.length > 40) return 'الاسم أطول من 40 حرف'; } if (a.type !== undefined) w.type = text(a.type).slice(0, 24); if (shady(`${w.name ?? ''} ${w.type ?? ''}`)) return 'الاسم فيه رابط أو رقم حساب، وهذا ما ينحفظ هنا';
  if (a.amount !== undefined && a.amount !== null) { if (typeof a.amount !== 'number' || !(a.amount >= 0) || a.amount >= 1e7) return 'المبلغ مو صحيح'; w.amount = a.amount; } if (a.repeat !== undefined || !old) { if (typeof a.repeat !== 'string' || !Object.hasOwn(REPEAT, a.repeat)) return 'التكرار مو صحيح'; w.every = REPEAT[a.repeat]; }
  const date = a.date ?? undefined; if (date !== undefined && date !== '' && !day(date)) return `التاريخ «${String(date).slice(0, 20)}» مو صحيح`; if (a.remind_days_before !== undefined) { if (![-1, 0, 1, 2, 3, 7].includes(a.remind_days_before)) return 'وقت التذكير مو صحيح'; w.before = a.remind_days_before; } if (a.auto_paid !== undefined) w.auto = a.auto_paid === true;
  const left = a.payments_left ?? undefined; if (left !== undefined && (!Number.isInteger(left) || left < 0 || left > 600)) return 'عدد الدفعات مو صحيح';
  const x = { type: '', amount: 0, auto: false, every: 'm1', first: '', last: '', since: iso(T), before: 1, ...old, ...w, id: old?.id ?? newId };
  // تغيير الموعد أو التكرار يبدأ حساب جديد من اليوم، وغيره ما يحرك المواعيد
  const from = old?.first ? ahead(old, T, S.paid) : undefined, g = old?.last ? progress(old, T, S.paid) : null, moved = !old || (date !== undefined && date !== (from === undefined ? '' : iso(from))) || x.every !== old.every; if (moved) { x.first = date !== undefined ? date : from === undefined ? x.first : iso(from); x.since = iso(T); x.last = ''; }
  const c = x.every === 'once' ? 0 : left ?? (moved ? g?.left ?? 0 : undefined); if (c !== undefined) x.last = x.first && c > 0 ? lastOf(x.first, x.every, c, ahead({ ...x, last: '' }, T, S.paid)) : ''; return item(x) ?? 'البيانات مو صحيحة';
}
// لأي أداة ما تدعم الموصلات: شرح ينلصق لها، وردها ينلصق هنا
export const prompt = T => `أستخدم تطبيق «التزاماتي» يذكّرني باللي عليّ. حوّل كلامي اللي تحت إلى JSON بهذا الشكل بس، داخل مربع كود، وبدون أي كلام ثاني:

{"iltizam":[{"name":"سلفة محمد","type":"دين","amount":500,"date":"${iso(T + 14)}","repeat":"once"}]}

- name: وش هو، بحد أقصى 40 حرف.
- type: النوع مثل ما كتبته أنا (اشتراك، التزام، دين...). إذا ما قلته لا تكتبه.
- amount: مبلغ الدفعة الوحدة بالريال، رقم بس. إذا ما فيه مبلغ لا تكتبه.
- date: أقرب موعد بهذا الشكل YYYY-MM-DD. اليوم ${iso(T)}. إذا ما تعرفه لا تكتبه.
- repeat: وحدة من ${Object.keys(REPEAT).join(' / ')}.
- payments_left: كم دفعة باقي، إذا لها نهاية.
- remind_days_before: 0 أو 1 أو 2 أو 3 أو 7، إذا طلبت.
- auto_paid: true إذا ينخصم لحاله من البطاقة.
لا تكتب روابط ولا أرقام بطاقات أو حسابات. وإذا ناقصك شي مهم اسألني قبل.

اللي عليّ:
`;
// يطلع القائمة من رد الأداة حتى لو حوله كلام أو علامات كود. ترجع null إذا ما فيه قائمة
export function answer(s) {
  if (typeof s !== 'string' || s.length > 60000) return null; const t = s.replace(/[\u201c\u201d\u00ab\u00bb]/g, '"').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '');
  for (let i = t.indexOf('{'), tries = 0; i >= 0 && tries < 50; i = t.indexOf('{', i + 1), tries++) { let depth = 0, quoted = false; for (let j = i; j < t.length; j++) { const c = t[j]; if (quoted) { if (c === '\\') j++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{') depth++; else if (c === '}' && !--depth) { try { const o = JSON.parse(t.slice(i, j + 1)); if (Array.isArray(o?.iltizam)) return o.iltizam.slice(0, 50); } catch { /* مو هذي */ } break; } } } return null;
}
