// أداة الشاشة الرئيسية لأي جوال: مواعيدك تنزل بتقويم الجوال برابط للعرض بس، وأداة التقويم الجاهزة تعرضها.
// c = { t: مفتاح الرابط، w: سر التعديل وما يطلع من هالجهاز، m: مع المبالغ، h وat: آخر نسخة مرفوعة }
import { calOf, lock, newToken } from './crypt.js';
import { SERVER, send } from './push.js';
export const fresh = () => ({ t: newToken(), w: newToken(), m: true, h: '', at: 0 });
export const address = c => `${SERVER}/cal/${c.t}.ics`, phone = c => address(c).replace(/^https?:/, 'webcal:'), google = c => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(phone(c))}`;
export const put = async (c, o) => send('/cal', { id: await calOf(c.t), w: c.w, d: await lock(c.t, o) });
export const close = async c => send('/uncal', { id: await calOf(c.t), w: c.w });
