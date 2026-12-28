// القائمة كتقويم (RFC 5545) يشترك فيه تقويم الجوال: كل موعد يوم كامل، واللي اندفع ما يطلع. للعرض بس، بدون تنبيهات لأن التطبيق يرسلها
import { enc } from '../crypt.js';
import { LATE, between, isDue, iso, num } from '../dues.js';
import { list, riyal } from '../remind.js';
const HOST = 'iltizam.supermansouer.workers.dev', AHEAD = 400, MOST = 1500, esc = s => s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\\;,]/g, c => '\\' + c), flat = n => iso(n).replace(/-/g, '');
// المواصفة تطلب شي واحد على الأقل داخل الملف، فالتقويم الفاضي يطلع فيه توقيت بس
const NONE = ['BEGIN:VTIMEZONE', 'TZID:UTC', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0000', 'END:STANDARD', 'END:VTIMEZONE'];
// السطر 75 بايت بالأكثر، والباقي ينزل تحته بعد مسافة، بدون ما ينقسم حرف
const fold = s => { const L = ['']; let n = 0; for (const c of s) { const b = enc(c).length; if (n + b > (L.length > 1 ? 74 : 75)) { L.push(''); n = 0; } L[L.length - 1] += c; n += b; } return L.join('\r\n '); };
export function calendar(S, today, money, at) {
  const stamp = new Date(at).toISOString().replace(/[-:]|\.\d+/g, ''), E = S.items.filter(x => x.first).flatMap(x => between(x, today - LATE, today + AHEAD).filter(n => isDue(x, n, today, S.paid)).map(n => ({ x, n }))).sort((a, b) => a.n - b.n || b.x.amount - a.x.amount).slice(0, MOST);
  const event = ({ x, n }) => { const all = x.last ? between(x, num(x.first), num(x.last)).length : 0, nth = all > 1 && `${x.amount ? 'الدفعة' : 'المرة'} ${between(x, num(x.first), n).length} من ${all}`, more = list(x.type, nth, x.auto && 'ينخصم لحاله'); return ['BEGIN:VEVENT', `UID:${x.id}-${flat(n)}@${HOST}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(n)}`, `DTEND;VALUE=DATE:${flat(n + 1)}`, `SUMMARY:${/^[^\u0590-\u08ff]*[a-z]/i.test(x.name) ? '\u200f' : ''}${esc(list(x.name, money && riyal(x.amount)))}`, ...(more ? [`DESCRIPTION:${esc(more)}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT']; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${HOST}//AR`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:التزاماتي', 'NAME:التزاماتي', 'X-APPLE-CALENDAR-COLOR:#03642B', 'COLOR:darkgreen', 'REFRESH-INTERVAL;VALUE=DURATION:PT4H', 'X-PUBLISHED-TTL:PT4H', ...(E.length ? E.flatMap(event) : NONE), 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
