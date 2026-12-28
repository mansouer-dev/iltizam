// الأدوات اللي يشوفها كلود: وش التطبيق، ووش يقدر يسوي فيه. الشرح بالإنجليزي لأنه موجّه للنموذج، والردود بالعربي
import { EVERY, ahead, between, iso, isDue, key, lastOf, next, num, parts, progress } from '../dues.js';
import { act, day, item } from '../list.js';
import { days, list, money, pays, riyal, wait } from '../remind.js';

const REPEAT = { monthly: 'm1', every_2_weeks: 'w2', weekly: 'w1', every_2_months: 'm2', every_3_months: 'm3', every_6_months: 'm6', yearly: 'y1', once: 'once' }, WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const GUIDE = `«التزاماتي» is the user's private list of what they owe or must not forget: subscriptions, obligations, debts, rent, renewals, any dated thing. It shows on a calendar in their app and sends a phone notification before each date. Use these tools whenever the user mentions such a thing and wants it kept, changed, ticked or listed. The user names the type in their own words, so pass that word as it is and never invent one. Several things in one message go in one add_items call. If the amount is a total over several payments, send the amount of ONE payment and payments_left. If a date is missing, ask once; if they don't know it, leave it out. Never store card or account numbers or passwords. Answer in the user's language, briefly.`;
const fields = {
  name: { type: 'string', maxLength: 40, description: 'What it is, in the user\'s words' },
  type: { type: 'string', maxLength: 24, description: 'The kind, exactly as the user calls it (اشتراك, التزام, دين, إيجار, موعد…). Leave out if they did not say' },
  amount: { type: 'number', minimum: 0, maximum: 9999999, description: 'Riyals for ONE payment. Leave out if there is no amount' },
  date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Next due date, YYYY-MM-DD. Leave out if unknown' },
  repeat: { type: 'string', enum: Object.keys(REPEAT), description: 'How often it comes back. "once" for a single date' },
  payments_left: { type: 'integer', minimum: 0, maximum: 600, description: 'Payments remaining, counting the next one. Leave out or 0 if it is open-ended' },
  remind_days_before: { type: 'integer', enum: [-1, 0, 1, 2, 3, 7], description: 'Days before the date to notify. 0 is the same day, -1 is never. Default 1' },
  auto_paid: { type: 'boolean', description: 'true if it is charged by itself (such as a subscription on a card), so there is nothing to tick' }
}, id = { type: 'string', description: 'The id from list_items' };
const tool = (name, title, description, properties, required, hints) => ({ name, title, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { title, openWorldHint: false, readOnlyHint: false, destructiveHint: false, ...hints } });
export const TOOLS = [
  tool('list_items', 'يعرض قائمتك', 'The whole list with ids, types, amounts, next dates, payments left and what is overdue. Call it before edit_item, mark_done or delete_item, and when the user asks what they owe or what is coming.', {}, [], { readOnlyHint: true }),
  tool('add_items', 'يضيف لقائمتك', 'Adds one or more things to the list. They show in the app and their notifications are scheduled at once.', { items: { type: 'array', minItems: 1, maxItems: 30, items: { type: 'object', properties: fields, required: ['name', 'repeat'], additionalProperties: false } } }, ['items'], {}),
  tool('edit_item', 'يعدّل عنصر', 'Changes only the given fields of one item.', { id, ...fields }, ['id'], { idempotentHint: true }),
  tool('mark_done', 'يعلّم إنك دفعت أو خلصت', 'Ticks one date of an item as paid or done, so it no longer reminds. Without a date it ticks the next open one. undo takes the tick back.', { id, date: { ...fields.date, description: 'Which due date, YYYY-MM-DD. Leave out for the next open one' }, undo: { type: 'boolean' } }, ['id'], {}),
  tool('delete_item', 'يحذف عنصر', 'Removes an item for good. Only when the user asks to delete or cancel it.', { id }, ['id'], { destructiveHint: true, idempotentHint: true })
];

const line = (x, S, T) => { const n = x.first ? ahead(x, T, S.paid) : undefined, g = x.last ? progress(x, T, S.paid) : null; return `${list(x.name, x.type, riyal(x.amount), EVERY[x.every], !x.first ? 'بدون تاريخ' : n === undefined ? 'خلص' : n < T ? `متأخر ${days(T - n)} (${iso(n)})` : `${WD[parts(n).w]} ${iso(n)} (${wait(n - T)})`, g?.left && g.n > 1 && `باقي ${pays(g.left, x)}`, x.auto && 'ينخصم لحاله')} [id: ${x.id}]`; };
const bad = text => ({ text, error: true, ops: [] }), clean = s => typeof s === 'string' ? s : undefined;
// يحوّل كلام كلود لعنصر، ويرجع سبب الرفض إذا فيه شي مو صحيح
function shape(a, old, S, T, newId) {
  const w = {}; if (a.name !== undefined || !old) { w.name = clean(a.name)?.trim() ?? ''; if (!w.name) return 'الاسم ناقص'; if (w.name.length > 40) return 'الاسم أطول من 40 حرف'; } if (a.type !== undefined) w.type = clean(a.type) ?? '';
  if (a.amount !== undefined) { if (!(+a.amount >= 0) || +a.amount >= 1e7) return 'المبلغ مو صحيح'; w.amount = +a.amount; } if (a.repeat !== undefined || !old) { if (!Object.hasOwn(REPEAT, a.repeat)) return 'التكرار مو صحيح'; w.every = REPEAT[a.repeat]; }
  if (a.date !== undefined && a.date !== '' && !day(a.date)) return `التاريخ «${String(a.date).slice(0, 20)}» مو صحيح`; if (a.remind_days_before !== undefined) { if (![-1, 0, 1, 2, 3, 7].includes(a.remind_days_before)) return 'وقت التذكير مو صحيح'; w.before = a.remind_days_before; } if (a.auto_paid !== undefined) w.auto = a.auto_paid === true;
  const left = a.payments_left; if (left !== undefined && (!Number.isInteger(left) || left < 0 || left > 600)) return 'عدد الدفعات مو صحيح';
  const x = { type: '', amount: 0, auto: false, every: 'm1', first: '', last: '', since: iso(T), before: 1, ...old, ...w, id: old?.id ?? newId };
  // تغيير الموعد أو التكرار يبدأ حساب جديد من اليوم، وغيره ما يحرك المواعيد
  const from = old?.first ? ahead(old, T, S.paid) : undefined, g = old?.last ? progress(old, T, S.paid) : null, moved = !old || (a.date !== undefined && a.date !== (from === undefined ? '' : iso(from))) || x.every !== old.every; if (moved) { x.first = a.date !== undefined ? a.date : from === undefined ? x.first : iso(from); x.since = iso(T); x.last = ''; }
  const c = x.every === 'once' ? 0 : left ?? (moved ? g?.left ?? 0 : undefined); if (c !== undefined) x.last = x.first && c > 0 ? lastOf(x.first, x.every, c, ahead({ ...x, last: '' }, T, S.paid)) : ''; return item(x) ?? 'البيانات مو صحيحة';
}
// ينفذ الأداة على نسخة من القائمة، ويرجع الرد والتعديلات اللي تنطبق على الجوال
export function run(name, a, S, T) {
  const ops = [], put = op => { ops.push(op); return act(S, op); }, tail = S.sub ? '' : '\nالتنبيهات مقفلة بالتطبيق، فما يجيه إشعار لين يفعّلها من زر الجرس.', find = () => S.items.find(x => x.id === a.id), gone = bad('ما لقيت هالعنصر. اعرض القائمة وخذ رقمه منها.');
  if (!a || typeof a !== 'object' || Array.isArray(a)) return bad('المدخلات مو صحيحة.');
  if (name === 'list_items') {
    const p = parts(T), end = Date.UTC(p.y, p.m, 0) / 864e5, open = S.items.filter(x => x.first).flatMap(x => between(x, T - 7, end).filter(n => isDue(x, n, T, S.paid)).map(() => x.amount)).concat(S.items.filter(x => !x.first && x.every === 'm1').map(x => x.amount)), rank = x => { const n = x.first ? ahead(x, T, S.paid) : undefined; return n ?? 1e9; };
    return { ops, text: S.items.length ? `اليوم ${WD[p.w]} ${iso(T)}. باقي عليه لين نهاية الشهر ${money(open.reduce((s, v) => s + v, 0))} ريال.\n${[...S.items].sort((x, y) => rank(x) - rank(y)).map(x => line(x, S, T)).join('\n')}${tail}` : `القائمة فاضية. اليوم ${WD[p.w]} ${iso(T)}.` };
  }
  if (name === 'add_items') {
    const L = Array.isArray(a.items) ? a.items.slice(0, 30) : []; if (!L.length) return bad('ما فيه شي ينضاف.'); if (S.items.length + L.length > 200) return bad('القائمة وصلت حدها، 200 عنصر.');
    const say = [], no = []; for (const d of L) { const x = d && typeof d === 'object' ? shape(d, null, S, T, 'c' + crypto.randomUUID().replace(/-/g, '').slice(0, 16)) : 'البيانات مو صحيحة'; if (typeof x === 'string') no.push(`ما انضاف «${String(d?.name ?? '').slice(0, 40)}»: ${x}.`); else { put({ k: 'put', x }); say.push(`انضاف: ${line(x, S, T)}`); if (x.first && num(x.first) < T && next(x, T) === undefined) say.push(`تاريخه ${x.first} مضى، فتأكد منه.`); } }
    return { ops, error: !say.length, text: [...say, ...no].join('\n') + (say.length ? tail : '') };
  }
  const x = find(); if (!x) return gone;
  if (name === 'edit_item') { const y = shape(a, x, S, T); if (typeof y === 'string') return bad(`${y}.`); put({ k: 'put', x: y }); return { ops, text: `تعدّل: ${line(y, S, T)}${tail}` }; }
  if (name === 'delete_item') { put({ k: 'del', id: x.id }); return { ops, text: `انحذف: ${x.name}.` }; }
  if (name === 'mark_done') {
    if (x.auto) return bad(`${x.name} ينخصم لحاله، فما يحتاج علامة.`); if (!x.first) return bad(`${x.name} ما له تاريخ.`); const undo = a.undo === true, done = Object.keys(S.paid).filter(k => k.startsWith(`${x.id}|`)).map(k => +k.split('|')[1]).sort((p, q) => q - p); if (a.date !== undefined && isNaN(num(a.date))) return bad('التاريخ مو صحيح.');
    const n = a.date !== undefined ? num(a.date) : undo ? done[0] : ahead(x, T, S.paid); if (n === undefined || (undo ? S.paid[key(x, n)] === undefined : next(x, n) !== n)) return bad(undo ? 'ما فيه علامة تنشال بهالتاريخ.' : `${x.name} ما له موعد بهالتاريخ.`);
    put({ k: undo ? 'unpay' : 'pay', id: x.id, n, at: T }); return { ops, text: `${undo ? 'انشالت العلامة عن' : 'تم'} ${x.name}، ${iso(n)}.\n${line(x, S, T)}` };
  }
  return bad('أداة غير معروفة.');
}
