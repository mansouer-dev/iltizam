// التزاماتي: القائمة محفوظة بهالجهاز، وما يطلع منها شي إلا مشفّر: رسائل التنبيه، ونسخة لأداة الذكاء إذا ربطها صاحبها.
import { at, parts, iso, num, next, between, lastOf, here, key, isDue, current, ahead, progress, EVERY, TIMES } from './dues.js';
import { item, read, day, before, fix } from './list.js';
import { plan, cnt, days, wait, money, riyal, pays, list } from './remind.js';
import * as Push from './push.js';
import * as Link from './link.js';
import * as Cal from './cal.js';
import { answer, prompt as guideText, shape } from './ask.js';
import { b64, un64 } from './crypt.js';

const $ = s => document.querySelector(s), mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const sum = L => fix(L.reduce((n, x) => n + x, 0)), nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), say = (n, y) => { const p = parts(n); return `${WD[p.w]} ${p.d} ${MO[p.m - 1]}${y ? ` ${p.y}` : ''}`; }, short = n => `${parts(n).d} ${MO[parts(n).m - 1]}`, clock = h => `${h % 12 || 12} ${h < 12 ? 'الصبح' : h < 15 ? 'الظهر' : h < 18 ? 'العصر' : 'المساء'}`;
const android = /Android/.test(navigator.userAgent), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ————— المحفوظ: أي شي ينقرأ ينفحص قبل ما ينعرض
const KEY = 'iltizam', load = o => ({ ...read(o), hour: Number.isInteger(o?.hour) && o.hour >= 6 && o.hour <= 23 ? o.hour : 10, before: before(o?.before), push: o?.push === true, quiet: o?.quiet === true, sent: typeof o?.sent === 'string' ? o.sent.slice(0, 80) : '', sentAt: +o?.sentAt || 0, link: /^[\w-]{43}$/.test(o?.link?.t) ? { t: o.link.t, ack: Number.isInteger(o.link.ack) ? o.link.ack : 0, h: typeof o.link.h === 'string' ? o.link.h.slice(0, 80) : '', used: +o.link.used || 0 } : null, cal: [o?.cal?.t, o?.cal?.w].every(x => typeof x === 'string' && /^[\w-]{43}$/.test(x)) ? { t: o.cal.t, w: o.cal.w, m: o.cal.m !== false, h: typeof o.cal.h === 'string' ? o.cal.h.slice(0, 80) : '', at: +o.cal.at || 0 } : null, told: o?.told === true, back: o?.back && Array.isArray(o.back.items) ? { ...read(o.back), at: +o.back.at || 0 } : null });
let S = load(null), mem = false; try { S = load(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { mem = true; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...S })); } catch { if (!mem) tell('متصفحك ما يسمح بالحفظ، فالقائمة تروح إذا قفلت الصفحة.'); mem = true; } };
let today = here(), view = parts(today), pick = null, fail = false, prompt = null, hint = S.push && !S.cal && !S.told;   // hint: نقترح أداة الشاشة مرة وحدة، وبعد ما تتضبط التنبيهات
const change = () => { save(); draw(); later(); };

// ————— الرسم
let due = 0; const draw = () => { if (!due) due = requestAnimationFrame(() => { due = 0; paint(); }); };
function paint() {
  const { items, paid } = S, from = at(view.y, view.m, 1), to = at(view.y, view.m + 1, 0), dated = items.filter(x => x.first), loose = items.filter(x => !x.first), sort = (a, b) => a.day - b.day || b.amount - a.amount;
  const L = dated.flatMap(x => between(x, from, to).map(n => ({ x, day: n, amount: x.amount, open: isDue(x, n, today, paid) }))).sort(sort), by = new Map(); L.forEach(o => by.set(o.day, [...by.get(o.day) ?? [], o]));
  const now = parts(today), month = `${MO[view.m - 1]}${view.y === now.y ? '' : ` ${view.y}`}`; $('#mo').replaceChildren(MO[view.m - 1], mk('span', '', view.y)); $('#now').hidden = view.y === now.y && view.m === now.m;
  $('#grid').replaceChildren(...Array.from({ length: parts(from).w }, () => mk('span')), ...Array.from({ length: to - from + 1 }, (_, i) => { const n = from + i, D = by.get(n), b = mk('button', [D && (D.some(o => o.open) ? 'due' : 'was'), n < today && 'past', n === today && 'today'].filter(Boolean).join(' ')); b.append(mk('b', '', i + 1)); const v = D && sum(D.map(o => o.amount)); if (v) b.append(mk('small', '', v.toLocaleString('en-US')));
    b.setAttribute('aria-pressed', pick === n); b.setAttribute('aria-label', `${say(n)}${n === today ? '، اليوم' : ''}${D ? `، ${D.map(o => `${o.x.name} ${riyal(o.amount)}${o.open ? '' : ' خلصت'}`).join('، ')}` : ''}`); b.onclick = () => { pick = pick === n ? null : n; draw(); }; return b; }));
  // اللي ما تحدد يومه وهو شهري يدخل بالمجموع، لأنه أكيد ينزل مرة بالشهر
  const flat = loose.filter(x => x.every === 'm1').map(x => x.amount), left = sum([...L.filter(o => o.open).map(o => o.amount), ...(to >= today ? flat : [])]), all = sum([...L.map(o => o.amount), ...flat]);
  $('#sl').textContent = to < today ? `مجموع ${month}` : `باقي عليك في ${month}`; const open = L.filter(o => o.open).length, bare = !all && L.length;
  $('#sv').replaceChildren(bare ? String(to < today ? L.length : open) : money(to < today ? all : left), mk('small', '', bare ? 'موعد' : 'ريال')); $('#st').textContent = bare ? '' : to >= today && all > left ? `من ${money(all)}` : '';
  // أقرب موعد، بغض النظر عن الشهر المعروض
  const soon = dated.map(x => ({ x, n: ahead(x, today, paid) })).filter(o => o.n !== undefined).sort((a, b) => a.n - b.n || b.x.amount - a.x.amount)[0], w = soon && soon.n - today; $('#soon').hidden = !soon; if (soon) { $('#soon').className = `soon${w < 0 ? ' late' : ''}`; $('#nn').textContent = soon.x.name; $('#nw').textContent = w < 0 ? `متأخر ${days(-w)}` : wait(w); $('#nd').textContent = list(soon.x.type, riyal(soon.x.amount), say(soon.n)); $('#np').textContent = did(soon.x); $('#np').hidden = soon.x.auto || w > 3; $('#np').onclick = () => toggle(soon.x, soon.n); }
  $('#loose').hidden = !loose.length; $('#lr').replaceChildren(...loose.map(x => row({ x })));
  const T = pick === null ? L : by.get(pick) ?? [], up = T.filter(o => o.open || o.day >= today), old = T.filter(o => !up.includes(o)); $('#lt').textContent = pick === null ? month : say(pick); $('#clear').hidden = pick === null; $('#list').replaceChildren(...up.map(row), ...(old.length && up.length ? [mk('li', 'sep', 'اللي مرّت')] : []), ...old.map(row)); $('#empty').hidden = T.length > 0; $('#start').hidden = items.length > 0;
  $('#empty').textContent = pick !== null ? 'ما عليك شي بهاليوم. الزر تحت يضيف عليه.' : !items.length ? 'اكتب أول شي تبي أذكّرك فيه، ويطلع لك على التقويم ويجيك إشعار قبل موعده.' : loose.length && !dated.length ? 'حدد تاريخها فوق وتطلع لك على التقويم.' : 'ما عليك شي بهالشهر.';
  $('#add').textContent = pick === null ? (items.length ? 'أضف' : 'أضف أول واحد') : `أضف على ${say(pick)}`; plans(); costs(); tip(); badge();
}
const did = x => x.amount ? 'دفعتها' : 'خلصتها';
function row({ x, day: n, open }) {
  const { paid } = S, late = open && n < today, li = mk('li', n === undefined ? 'ask' : late ? 'late' : open ? '' : 'gone'), b = mk('button', 'row'), a = mk('span'), z = mk('span'), g = x.last ? progress(x, today, paid) : null;
  a.append(mk('b', '', x.name), mk('small', '', list(n !== undefined && WD[parts(n).w], x.type, x.every !== 'once' && EVERY[x.every], g?.left && g.n > 1 && `باقي ${pays(g.left, x)}`))); if (x.amount) z.append(mk('b', '', money(x.amount))); z.append(mk('small', '', n === undefined ? 'حدد اليوم' : late ? `متأخر ${days(today - n)}` : paid[key(x, n)] !== undefined ? did(x) : wait(n - today)));
  b.append(mk('i', '', n === undefined ? '؟' : parts(n).d), a, z); b.setAttribute('aria-label', list(`عدّل ${x.name}`, riyal(x.amount), n === undefined ? 'ما له يوم' : say(n))); b.onclick = () => edit(x.id); li.append(b);
  if (n !== undefined && !x.auto && (open || paid[key(x, n)] !== undefined)) { const t = mk('button', 'tick'); t.setAttribute('role', 'checkbox'); t.setAttribute('aria-checked', !open); t.setAttribute('aria-label', `${did(x)}: ${x.name}، ${short(n)}`); t.onclick = () => toggle(x, n); li.append(t); }
  else if (x.auto && open) { const s = mk('span', 'auto'); s.append($('#auto').content.cloneNode(true)); s.title = 'ينخصم لحاله'; li.append(s); }
  return li;
}
function toggle(x, n) { const k = key(x, n), on = S.paid[k] === undefined; if (on) S.paid[k] = today; else delete S.paid[k]; for (const [q] of Object.entries(S.paid)) if (+q.split('|')[1] < today - 800) delete S.paid[q]; change(); const g = x.last ? progress(x, today, S.paid) : null;
  if (on) tell(g ? g.left ? list(`باقي ${pays(g.left, x)}`, riyal(g.left * x.amount)) : `خلصت ${x.name} كله، مبروك!` : `${did(x)}: ${x.name}`, () => { delete S.paid[k]; change(); }); }
function plans() {
  const P = S.items.filter(x => x.first && x.last && x.every !== 'once').map(x => ({ x, g: progress(x, today, S.paid) })).filter(o => o.g?.n > 1 && o.g.left).sort((a, b) => a.g.end - b.g.end); $('#parts').hidden = !P.length; const rest = sum(P.map(o => o.g.left * o.x.amount)); $('#pt').textContent = rest ? `باقي ${riyal(rest)}` : '';
  $('#pl').replaceChildren(...P.map(({ x, g }) => { const li = mk('li'), b = mk('button'), m = mk('em'), N = Math.min(g.n, 24); m.append(...Array.from({ length: N }, (_, i) => mk('i', i < Math.round(g.paid * N / g.n) ? 'on' : ''))); b.append(mk('b', '', x.name), mk('b', '', x.amount ? money(g.left * x.amount) : ''), m, mk('small', '', `${x.amount ? 'اندفع' : 'خلص'} ${g.paid} من ${g.n}، وآخرها ${short(g.end)}${parts(g.end).y === parts(today).y ? '' : ` ${parts(g.end).y}`}`)); b.setAttribute('aria-label', `عدّل ${x.name}، باقي ${pays(g.left, x)}`); b.onclick = () => edit(x.id); li.append(b); return li; }));
}
// التكلفة بالسنة، مقسومة على الأنواع اللي كتبها صاحبها
function costs() {
  const { items } = S, year = x => sum(x.first ? between(x, today, today + 364).map(() => x.amount) : [x.amount * TIMES[x.every]]), M = new Map();
  for (const x of items) { const v = year(x), k = x.type || 'بدون نوع', g = M.get(k) ?? { k, n: 0, v: 0 }; if (v) M.set(k, { k, n: g.n + 1, v: fix(g.v + v) }); }
  let G = [...M.values()].sort((a, b) => b.v - a.v); if (G.length > 6) { const R = G.slice(5); G = [...G.slice(0, 5), { k: 'الباقي', n: R.reduce((n, g) => n + g.n, 0), v: sum(R.map(g => g.v)) }]; } const top = Math.max(...G.map(g => g.v)); $('#cost').hidden = !G.length;
  $('#cl').replaceChildren(...G.map(g => { const li = mk('li'), t = mk('em'), i = mk('i'); i.style.width = `${100 * g.v / top}%`; t.append(i); li.append(mk('b', '', g.k), mk('b', '', `${money(g.v)} ريال`), t, mk('small', '', `${cnt(g.n, 'شي واحد', 'شيئين', 'أشياء', 'شي')}، بمعدل ${money(g.v / 12)} ريال بالشهر`)); return li; }));
  // أثقل شهر قدامك: ينذكر بس إذا كان أعلى من المعتاد بشي واضح
  const Y = Array.from({ length: 12 }, (_, i) => { const p = parts(at(parts(today).y, parts(today).m + 1 + i, 1)), a = at(p.y, p.m, 1), z = at(p.y, p.m + 1, 0), D = items.flatMap(x => x.first ? between(x, a, z).map(() => x) : []); return { p, v: sum(D.map(x => x.amount)), D }; }), mid = [...Y].sort((a, b) => a.v - b.v)[5].v, H = [...Y].sort((a, b) => b.v - a.v)[0], why = H.D.filter(x => !['m1', 'w1', 'w2'].includes(x.every)).sort((a, b) => b.amount - a.amount)[0];
  $('#heavy').hidden = !(why && H.v > mid * 1.25); if (why) $('#heavy').textContent = `أثقل شهر قدامك ${MO[H.p.m - 1]} ${H.p.y}: ${money(H.v)} ريال، وأكبرها ${why.name} (${money(why.amount)}).`;
}
const go = k => { const p = parts(at(view.y, view.m + k, 1)); view = { y: p.y, m: p.m }; pick = null; draw(); };
$('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1); $('#now').onclick = () => { view = parts(today); pick = null; draw(); }; $('#clear').onclick = () => { pick = null; draw(); };
{ const g = $('#grid'); let x0 = null, y0 = 0; g.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true }); g.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(dy)) { e.preventDefault(); go(dx > 0 ? 1 : -1); } }); }

// ————— الإضافة والتعديل
let id = '', was = null, mine = false, hush = 0; const F = { name: $('#en'), type: $('#ek'), amount: $('#ea'), every: $('#ev'), first: $('#ed'), count: $('#el'), before: $('#eb'), auto: $('#eu') }, show = d => { if (!d.open) d.showModal(); };
$('#ev').append(...Object.entries(EVERY).map(([k, t]) => { const o = mk('option', '', t); o.value = k; return o; })); $('#hr').append(...Array.from({ length: 17 }, (_, i) => { const o = mk('option', '', `الساعة ${clock(i + 6)}`); o.value = i + 6; return o; }));
const WHEN = Object.fromEntries([...F.before.options].map(o => [o.value, o.textContent])), latin = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/٫/g, '.').replace(/[٬،,\s]/g, ''), whole = s => parseInt(latin(s), 10) || 0;
// الأنواع اللي كتبها قبل، الأكثر أول
const types = () => { const M = new Map(); for (const x of S.items) if (x.type) M.set(x.type, (M.get(x.type) ?? 0) + 1); return [...M].sort((a, b) => b[1] - a[1]).map(t => t[0]).slice(0, 8); };
function edit(i) {
  id = i; mine = !!i; const x = S.items.find(o => o.id === i) ?? null, g = x?.last ? progress(x, today, S.paid) : null, n = x?.first ? ahead(x, today, S.paid) ?? num(x.first) : NaN; was = x && { ...x, show: isNaN(n) ? '' : iso(n), count: g?.left ?? 0 };
  $('#eh').textContent = x ? 'عدّل' : 'وش أذكّرك فيه؟'; $('#er').hidden = !x; F.name.value = x?.name ?? ''; F.type.value = x?.type ?? ''; F.amount.value = x?.amount ? String(x.amount) : ''; F.every.value = x?.every ?? 'm1'; F.first.value = was ? was.show : pick !== null ? iso(pick) : ''; F.count.value = was?.count ? String(was.count) : ''; F.before.value = String(x?.before ?? S.before); F.auto.checked = x?.auto ?? false; for (const f of Object.values(F)) f.removeAttribute('aria-invalid');
  look(); show($('#edit')); if (x && !x.first) F.first.focus();
}
const form = () => ({ name: F.name.value.trim(), type: F.type.value.trim(), amount: latin(F.amount.value), every: F.every.value, first: F.first.value, count: whole(F.count.value), auto: F.auto.checked });
// المواعيد مثل ما بتنحفظ. المعاينة والحفظ يستخدمونها، فاللي تقراه هو اللي يصير
function make(v) {
  const same = !!was && v.first === was.show && v.every === was.every, first = same ? was.first : v.first, c = v.every === 'once' ? 0 : v.count, x = { id: id || 'new', auto: v.auto, every: v.every, first, last: '', since: same && was.since ? was.since : iso(today) };
  if (first && c > 0) x.last = same && c === was.count ? was.last : lastOf(first, v.every, c, ahead(x, today, S.paid)); return x;
}
function look() {
  // نفس اللي اختاره قبل لنفس النوع، ويقدر يغيره
  if (!mine) { const t = F.type.value.trim(); F.auto.checked = S.items.findLast(x => x.type === t && t)?.auto ?? /اشتراك/.test(t); }
  const v = form(), e = $('#ex'), sums = +v.amount || 0, T = types(); $('#elw').hidden = v.every === 'once'; e.classList.remove('bad'); $('#ell').textContent = sums ? 'كم دفعة باقي؟' : 'كم مرة باقي؟'; for (const o of F.before.options) if (+o.value > 0) o.textContent = `${WHEN[o.value]}${v.auto ? '' : '، وبيومها'}`;
  $('#ec').hidden = !!v.type || !T.length; $('#ec').replaceChildren(...T.map(t => { const b = mk('button', '', t); b.onclick = () => { F.type.value = t; look(); F.amount.focus(); }; return b; }));
  if (!day(v.first)) { e.textContent = 'إذا ما تدري عن التاريخ، احفظه وحدده بعدين.'; return; }
  const x = make(v), n = num(x.first), z = num(x.last), a = ahead(x, today, S.paid), b = a === undefined ? undefined : next(x, a + 1);
  e.textContent = a === undefined ? `كان يوم ${say(n, true)}، وخلص.` : `${a < today ? `متأخر من ${say(a)}` : a === today ? 'اليوم' : `الجاي ${say(a)}`}${b !== undefined ? `، وبعده ${short(b)}` : ''}.${x.last && v.count > 1 ? ` آخرها ${say(z, true)}${sums ? `، والباقي كله ${riyal(sums * v.count)}` : ''}.` : ''}`;
}
$('#edit').addEventListener('input', e => { if (e.target === F.auto) mine = true; look(); });
$('#ef').onsubmit = e => {
  e.preventDefault(); const v = form(), bad = !v.name ? ['name', 'اكتب اسمه.'] : !(+v.amount >= 0) || +v.amount >= 1e7 ? ['amount', 'اكتب المبلغ بالأرقام، مثل 45 أو 103.50، أو خله فاضي.'] : (v.first || F.first.validity.badInput) && !day(v.first) ? ['first', 'التاريخ مو صحيح.'] : v.count > 600 || v.count < 0 ? ['count', 'العدد مو صحيح.'] : null;
  for (const f of Object.values(F)) f.removeAttribute('aria-invalid'); if (bad) { const t = $('#ex'); t.textContent = bad[1]; t.classList.add('bad'); F[bad[0]].setAttribute('aria-invalid', 'true'); F[bad[0]].focus(); return; }
  const x = item({ ...make(v), id: id || nid(), name: v.name, type: v.type, amount: +v.amount, before: +F.before.value }); if (!x) return; S.before = x.before;
  const i = S.items.findIndex(o => o.id === x.id), old = S.items[i]; if (i >= 0) S.items[i] = x; else S.items.push(x); $('#edit').close(); const n = x.first ? ahead(x, today, S.paid) : undefined; if (n !== undefined) { const q = parts(n); view = { y: q.y, m: q.m }; pick = null; } change(); navigator.storage?.persist?.().catch(() => {});
  tell(old ? `تعدّل: ${x.name}` : `انضاف: ${x.name}${n !== undefined ? `، ${wait(n - today)}` : ''}`, () => { const k = S.items.findIndex(o => o.id === x.id); if (k < 0) return; if (old) S.items[k] = old; else S.items.splice(k, 1); change(); });
};
$('#er').onclick = () => { const i = S.items.findIndex(o => o.id === id), old = S.items[i]; $('#edit').close(); if (!old) return; S.items.splice(i, 1); change(); tell(`انحذف: ${old.name}`, () => { S.items.splice(i, 0, old); change(); }); };
$('#add').onclick = () => edit(''); $('#hv').onclick = () => $('#rs').onclick(); $('#hc2').onclick = () => $('#ai').onclick();
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); });
function tell(t, undo) { const h = $('#say'); clearTimeout(hush); h.replaceChildren(mk('span', '', t)); if (undo) { const b = mk('button', '', 'تراجع'); b.onclick = () => { undo(); h.hidden = true; }; h.append(b); } h.hidden = false; hush = setTimeout(() => { h.hidden = true; }, 7000); }

// ————— التنبيهات
// الرسالة تطلع بالنافذة المفتوحة إذا فيه، لأن اللي وراها ما ينشاف
const note = t => { const e = document.querySelector('dialog[open] [role=status]'); if (e) { e.textContent = t; e.hidden = false; } else tell(t); };
let timer = 0, busy = false, again = false; const later = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
const mark = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
async function sync() {
  if (!S.push && !S.link && !S.cal) return; if (busy) { again = true; return; } busy = true; let bad = false;
  if (S.link) try { await pull(); } catch { bad = true; }
  if (S.cal) try { await feed(); } catch { bad = true; }
  if (S.push) try { const s = await Push.subscription(true); if (!s) S.push = Push.state() !== 'denied' && S.push; else { const L = plan(S.items, S.paid, S.hour), h = await mark(s.endpoint + JSON.stringify(L)); if (h !== S.sent || Date.now() - S.sentAt > 7 * 864e5) { await Push.upload(s, L); S.sent = h; S.sentAt = Date.now(); save(); } } } catch { bad = true; }
  fail = bad; busy = false; if (again) { again = false; return sync(); } tip(); if ($('#opts').open) status();
}
// تقويم الجوال: نسخة مشفّرة تنرفع إذا تغير شي، ومرة بالأسبوع عشان ما تنمسح
const recent = n => Object.fromEntries(Object.entries(S.paid).filter(([k]) => +k.split('|')[1] > today - n)), zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
async function feed(c = S.cal) { const o = { items: S.items, paid: recent(60), tz: zoneName(), money: c.m }, h = await mark(JSON.stringify(o)); if (h === c.h && Date.now() - c.at < 7 * 864e5) return; await Cal.put(c, o); c.h = h; c.at = Date.now(); save(); }
// تعديلات الأداة المربوطة: تنطبق على القائمة، وتبقى نسخة قبلها عشان يرجع لها متى ما بغى
async function pull() {
  const L = S.link, s = S.push ? await Push.subscription(true).catch(() => null) : null, sub = s && Push.keys(s), old = structuredClone({ items: S.items, paid: S.paid }), tz = zoneName();
  const names = await Link.exchange(S, L, () => ({ items: S.items, paid: recent(400), hour: S.hour, tz, sub, cal: S.cal && { t: S.cal.t, w: S.cal.w, m: S.cal.m } }), mark);
  if (names.length) S.back = { ...old, at: Date.now() }; save(); if ($('#bot').open) bot(); if (names.length) { draw(); tell(`أداتك حدّثت: ${names.slice(0, 3).join('، ')}${names.length > 3 ? '…' : ''}`, undoBot); }
}
function undoBot() { if (!S.back) return; Object.assign(S, { items: S.back.items, paid: S.back.paid, back: null }); change(); }
function bot(t) {
  const L = S.link, w = $('#bw'); $('#bl').hidden = !L; $('#bm').hidden = !!L; $('#bu').hidden = !S.back; if (S.back) $('#bu').textContent = `تراجع عن آخر تعديل منها (${short(here(new Date(S.back.at)))})`; if (L) $('#ba').href = Link.adder(L.t); else $('#ba').removeAttribute('href');
  w.textContent = t ?? (L ? `${L.used ? `آخر مرة انستخدم ${say(here(new Date(L.used)))}. ` : ''}الأداة اللي تربطها تشوف قائمتك وتعدلها، ومثلها أي أحد معه الرابط، فلا ترسله لأحد.` : 'الرابط لك أنت لحالك. تنحفظ من قائمتك نسخة مشفّرة بالسيرفر، ومفتاحها داخل رابطك، وتنمسح إذا فصلته.');
}
$('#ai').onclick = () => { $('#bm').disabled = false; bot(); show($('#bot')); };
$('#bm').onclick = async () => { $('#bm').disabled = true; S.link = { t: Link.newToken(), ack: 0, h: '', used: 0 }; try { await pull(); } catch { S.link = null; save(); $('#bm').disabled = false; return bot('ما قدرنا نجهّزه الحين. تأكد من النت وجرب مرة ثانية.'); } bot(); };
$('#bc').onclick = async () => bot(await clip(Link.address(S.link.t)) ? 'انتسخ. الصقه بأداتك، ولا ترسله لأحد.' : 'ما قدرنا ننسخ من هالمتصفح.');
$('#bx').onclick = async () => { const t = S.link.t; try { await Link.close(t); } catch { return bot('ما قدرنا نفصله الحين. تأكد من النت وجرب مرة ثانية.'); } S.link = null; save(); $('#bm').disabled = false; bot('انفصل، وانمسحت النسخة من السيرفر.'); };
$('#bu').onclick = () => { undoBot(); bot('رجعت قائمتك مثل ما كانت قبل آخر تعديل.'); };
// أداة بدون موصلات: ننسخ لها الشرح، ونقرأ ردها هنا بنفس الفحص
$('#bp').onclick = async () => bot(await clip(guideText(today)) ? 'انتسخ الشرح. الصقه بأداتك واكتب بعده وش عليك، ثم انسخ ردها وارجع هنا.' : 'ما قدرنا ننسخ من هالمتصفح.');
$('#bq').onclick = async () => { $('#bot').close(); $('#rt').value = ''; $('#rw').textContent = ''; show($('#reply')); try { const t = await navigator.clipboard.readText(); if (answer(t)) $('#rt').value = t; } catch { /* ما سمح بالقراءة: يلصقه بنفسه */ } };
$('#rg').onclick = () => {
  const L = answer($('#rt').value), old = structuredClone({ items: S.items, paid: S.paid }), yes = [], no = []; if (!L) { $('#rw').textContent = 'ما لقينا قائمة بالرد. انسخه كامل مع مربع الكود، أو قل للأداة: رجّع JSON بس.'; return; }
  for (const a of L) { const x = shape(a, null, S, today, nid()); if (typeof x === 'string') no.push(`«${String(a?.name ?? '').slice(0, 30)}»: ${x}`); else if (S.items.length < 200) { S.items.push(x); yes.push(x.name); } }
  if (!yes.length) { $('#rw').textContent = no.length ? `ما انضاف شي. ${no.slice(0, 3).join('، ')}.` : 'القائمة اللي بالرد فاضية.'; return; }
  $('#reply').close(); change(); tell(`انضاف ${cnt(yes.length, 'شي واحد', 'شيئين', 'أشياء', 'شي')}${no.length ? `، وما انضاف ${no[0]}` : ''}`, () => { Object.assign(S, old); change(); });
};
// أداة الشاشة الرئيسية عن طريق تقويم الجوال
function widget(t) {
  const c = S.cal, a = $('#ka'); $('#kn').hidden = !!c; $('#ky').hidden = !c; a.hidden = android; a.target = ios ? '_self' : '_blank'; if (c) { a.href = ios ? Cal.phone(c) : Cal.google(c); $('#km').checked = c.m; } else a.removeAttribute('href');
  a.textContent = ios ? 'أضفها لتقويم الآيفون' : 'أضفها لتقويم قوقل'; $('#k1').textContent = ios ? 'اضغط «أضفها لتقويم الآيفون»، ووافق على الاشتراك.' : android ? 'انسخ الرابط. ومن كمبيوتر افتح calendar.google.com، ثم «إضافة تقاويم أخرى»، ثم «من عنوان URL»، والصقه. قوقل ما تقبله إلا من الكمبيوتر.' : 'اضغط «أضفها لتقويم قوقل» ووافق، ويطلع بتقويم جوالك.'; $('#k2').textContent = ios ? 'من شاشتك الرئيسية: اضغط مطوّل، ثم «إضافة أداة»، ثم التقويم، واختر الشكل اللي فيه قائمة المواعيد.' : 'من شاشة جوالك: اضغط مطوّل، ثم الأدوات، ثم تقويم قوقل.';
  $('#kw').textContent = t ?? (c ? `${ios ? 'الجوال يحدّث التقويم كل كم ساعة، فالجديد ما يطلع على طول.' : 'قوقل تحدّثه كل كم ساعة، وأحيانًا بعد يوم، وتقدر تقرا مواعيده لأنه بحسابك عندها.'} ورابطه يعرض بس وما يعدّل، بس لا ترسله لأحد.` : 'تنحفظ من قائمتك نسخة مشفّرة بالسيرفر، ومفتاحها داخل رابط تقويمك، وتنمسح إذا فصلته.');
}
$('#kb').onclick = () => { $('#opts').close(); $('#kn').disabled = false; widget(); show($('#cald')); };
$('#kn').onclick = async () => { if (!S.items.some(x => x.first)) return widget('أضف شي له تاريخ أول، عشان يطلع لك فيها.'); $('#kn').disabled = true; const c = Cal.fresh(); try { await feed(c); } catch { $('#kn').disabled = false; return widget('ما قدرنا نجهّزها الحين. تأكد من النت وجرب مرة ثانية.'); } S.cal = c; save(); widget(); later(100); };
$('#km').onchange = async () => { S.cal.m = $('#km').checked; save(); try { await feed(); widget(S.cal.m ? 'صارت المبالغ تطلع مع كل موعد.' : 'صار يطلع الاسم بس، بدون مبلغ.'); } catch { widget('ينحفظ إذا رجع النت.'); } later(100); };
$('#kc').onclick = async () => widget(await clip(Cal.address(S.cal)) ? ios ? 'انتسخ. إذا ما فتح معك الزر: بتطبيق التقويم اضغط زر التقويمات، ثم «إضافة تقويم»، ثم «إضافة تقويم اشتراك»، والصقه.' : 'انتسخ. الصقه بالتقويم مكان الرابط (URL).' : 'ما قدرنا ننسخ من هالمتصفح.');
$('#kx').onclick = async () => { try { await Cal.close(S.cal); } catch { return widget('ما قدرنا نفصلها الحين. تأكد من النت وجرب مرة ثانية.'); } S.cal = null; save(); $('#kn').disabled = false; widget('انفصلت، وانمسحت النسخة من السيرفر. وإذا بقى التقويم بجوالك، ألغِ اشتراكه من تطبيق التقويم.'); later(100); };
async function enable() {
  let bad = ''; try { const s = await Push.subscribe(); if (!s) bad = 'ما انسمح للتنبيهات. تقدر تفتحها من إعدادات الجوال.'; else { S.push = true; S.quiet = false; S.sent = ''; save(); await sync(); if (fail) bad = 'انفتحت، بس ما وصلنا لسيرفر التنبيهات. نحاول إذا رجع النت.'; } }
  catch { bad = 'ما قدرنا نشغّلها الحين. تأكد من النت وجرب مرة ثانية.'; } draw(); status(); if (bad) note(bad); else if (!$('#opts').open) tell('تمام، يجيك إشعار قبل كل موعد.');
}
function tip() {
  const h = $('#tip'), b = $('#tb'), st = Push.state(), put = (t, l, f) => { $('#tt').textContent = t; b.hidden = !l; b.textContent = l ?? ''; b.onclick = f; h.hidden = false; }, off = S.items.length > 0 && (!S.push || st !== 'on' || fail);
  $('#set').classList.toggle('off', off); $('#set').setAttribute('aria-label', `التنبيهات والإعدادات${off ? '، التنبيهات مقفلة' : ''}`);
  if (ios && !installed) put(S.items.length ? 'التنبيهات على الآيفون تشتغل إذا أضفت التطبيق لشاشتك.' : 'أضفه لشاشتك أول، عشان تجيك التنبيهات على الآيفون.', 'كيف أضيفه؟', guide); else if (S.items.length && (st === 'ask' || (st === 'on' && !S.push && !S.quiet))) put('فعّل التنبيهات ويجيك إشعار قبل كل موعد.', 'فعّلها', enable); else if (prompt && !installed) put('ثبّته على جهازك ويفتح مثل أي تطبيق.', 'ثبّته', async () => { const p = prompt; prompt = null; p.prompt(); await p.userChoice.catch(() => {}); tip(); }); else if ((S.push || S.link || S.cal) && fail) put('آخر تعديل ما وصل للسيرفر.', 'حاول الحين', () => { fail = false; sync(); }); else if (hint && S.push && !S.cal && S.items.some(x => x.first)) { if (!S.told) { S.told = true; save(); } put('تبي مواعيدك أداة على شاشتك الرئيسية؟', 'وريني', () => { hint = false; tip(); $('#kb').onclick(); }); } else h.hidden = true;
}
function status() {
  const st = Push.state(), p = $('#ps'), B = $('#pb'), btn = (t, f, c = '') => { const b = mk('button', `btn ${c}`, t); b.onclick = f; return b; }, L = plan(S.items, S.paid, S.hour); B.replaceChildren();
  if (ios && !installed) { p.textContent = 'أضف التطبيق لشاشتك أول، وبعدها تقدر تفعّلها من هنا.'; B.append(btn('كيف أضيفه؟', guide)); } else if (st === 'none') p.textContent = 'متصفحك ما يدعم التنبيهات. جربه من سفاري أو كروم.'; else if (st === 'denied') p.textContent = 'مقفلة من الجوال. افتح الإعدادات، ثم الإشعارات، ثم «التزاماتي»، واسمح لها.';
  else if (!S.push || st === 'ask') { p.textContent = 'يجيك إشعار قبل كل موعد، حتى والتطبيق مقفل.'; B.append(btn('فعّلها', enable)); }
  else { p.textContent = fail ? 'شغالة، بس آخر تعديل ما وصل للسيرفر. نحاول إذا رجع النت.' : L[0] ? `شغالة. الجاي ${say(here(new Date(L[0].at)))} الساعة ${clock(S.hour)}: ${L[0].t}` : 'شغالة. ما فيه موعد قريب يحتاج تذكير.'; B.append(btn('جرّب إشعار الحين', trial), btn('أوقفها', async () => { S.push = false; S.quiet = true; S.sent = ''; save(); try { const s = await Push.subscription(); if (s) await Push.stop(s); } catch { /* ما وصلنا للسيرفر، والجوال ما عاد يستقبل */ } draw(); status(); }, 'alt')); }
  $('#hr').value = S.hour;
}
async function trial() { try { const s = await Push.subscription(true); await Push.test(s, { t: 'التنبيهات شغالة', b: 'بهالشكل يجيك التذكير قبل كل موعد.', n: 1 }); note('انرسل. يوصلك خلال ثواني.'); } catch (e) { note(e.status === 429 ? 'لحظة، توّك جربت.' : 'ما انرسل. تأكد من النت وجرب مرة ثانية.'); } }
const badge = () => { if (!navigator.setAppBadge || Push.state() !== 'on') return; const n = S.items.filter(x => !x.auto && x.first).map(x => current(x, today, S.paid)).filter(c => c && !c.done && c.wait <= 1).length; (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); };
$('#hr').onchange = () => { S.hour = +$('#hr').value; change(); status(); }; $('#set').onclick = () => { wipe = 0; $('#wp').textContent = 'امسح كل شي'; status(); show($('#opts')); };
function guide() { $('#opts').close(); $('#hm').hidden = $('#hc').hidden = !S.items.length; show($('#how')); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; tip(); }); addEventListener('appinstalled', () => { prompt = null; tip(); }); addEventListener('online', () => { if (fail) sync(); });

// ————— النسخة الاحتياطية
const HEAD = 'iltizam1:', packed = () => HEAD + b64(new TextEncoder().encode(JSON.stringify({ items: S.items, paid: S.paid, hour: S.hour }))); let wipe = 0;
async function clip(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = mk('textarea'); a.value = t; a.className = 'soft'; (document.querySelector('dialog[open]') ?? document.body).append(a); a.select(); const done = document.execCommand('copy'); a.remove(); return done; } }
const copy = async (t, ok) => note(await clip(t) ? ok : 'ما قدرنا ننسخ من هالمتصفح.');
const backup = () => copy(packed(), 'انتسخت. احفظها بالملاحظات، أو الصقها بالتطبيق الجديد.'); $('#hc').onclick = () => copy(packed(), 'انتسخت. افتح التطبيق من شاشتك واضغط «عندك نسخة؟ الصقها».'); $('#bk').onclick = () => { $('#opts').close(); backup(); };
$('#tx').onclick = () => { $('#opts').close(); copy(S.items.map(x => { const c = x.first ? current(x, today, S.paid) : null; return list(x.name, x.type, riyal(x.amount), EVERY[x.every], c && `الجاي ${iso(c.day)}`, x.last && `آخرها ${x.last}`, x.auto && 'ينخصم لحاله'); }).join('\n') || 'القائمة فاضية', 'انتسخت القائمة كنص.'); };
$('#rs').onclick = () => { $('#opts').close(); $('#bt').value = ''; $('#bs').textContent = S.items.length ? 'النسخة تحل محل قائمتك الحالية.' : ''; show($('#back')); };
$('#bg').onclick = () => { let o = null; const t = $('#bt').value.replace(/\s+/g, ''); try { o = JSON.parse(new TextDecoder().decode(un64(t.slice(t.indexOf(HEAD) + HEAD.length)))); } catch { /* مو نسخة */ } const n = o && t.includes(HEAD) ? load(o) : null; if (!n?.items.length) { $('#bs').textContent = 'هذي مو نسخة من التطبيق. انسخها كاملة من أولها.'; return; }
  const old = structuredClone(S); Object.assign(S, { items: n.items, paid: n.paid, hour: n.hour }); $('#back').close(); change(); tell(`رجعت ${cnt(n.items.length, 'شي واحد', 'شيئين', 'أشياء', 'شي')}.`, () => { Object.assign(S, { items: old.items, paid: old.paid, hour: old.hour }); change(); }); };
$('#wp').onclick = () => { if (!wipe) { wipe = 1; $('#wp').textContent = 'متأكد؟ اضغط مرة ثانية'; return; } wipe = 0; $('#opts').close(); const old = structuredClone(S); S.items = []; S.paid = {}; change(); tell('انمسحت القائمة.', () => { S.items = old.items; S.paid = old.paid; change(); }); };

// ————— البداية، واليوم يتغير والتطبيق مفتوح
const tick = () => { const n = here(); if (n !== today) { const p = parts(today); if (view.y === p.y && view.m === p.m) view = parts(n); today = n; draw(); later(); } }; setInterval(() => { tick(); if (S.link && !document.hidden) sync(); }, 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); draw(); later(100); } });
addEventListener('storage', e => { if (e.key === KEY) { try { Object.assign(S, load(JSON.parse(e.newValue))); } catch { return; } draw(); } });
// نزلت نسخة جديدة والتطبيق مفتوح: نفتحها على طول، إلا إذا كان يكتب شي
if ('serviceWorker' in navigator && !window.__moved) { if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!document.querySelector('dialog[open]')) location.reload(); }, { once: true }); const T = window.trustedTypes?.createPolicy('iltizam', { createScriptURL: s => s === 'sw.js' ? s : '' }); navigator.serviceWorker.register(T ? T.createScriptURL('sw.js') : 'sw.js').catch(() => {}); }
if (!window.__moved) { paint(); later(100); }
