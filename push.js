// التنبيهات: الجوال يشفّر كل رسالة بمفتاحه هو قبل ما ترسل، والسيرفر يحفظ «متى» مع النص المشفّر بس.
import { seal, un64 } from './crypt.js';
export const SERVER = 'https://iltizam.supermansouer.workers.dev';
export const send = async (path, o) => { const r = await fetch(SERVER + path, { method: 'POST', body: JSON.stringify(o) }); if (!r.ok) throw Object.assign(Error('server'), { status: r.status }); return r.json(); };
const keys = s => [new Uint8Array(s.getKey('p256dh')), new Uint8Array(s.getKey('auth'))], can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const state = () => !can() ? 'none' : Notification.permission === 'denied' ? 'denied' : Notification.permission === 'granted' ? 'on' : 'ask';
export async function subscribe() {   // لازم يكون من ضغطة
  if (await Notification.requestPermission() !== 'granted') return null;
  return subscription(true);
}
export async function subscription(make) {
  if (!can() || Notification.permission !== 'granted') return null; const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription(); if (old || !make) return old;
  const r = await fetch(SERVER + '/key'); if (!r.ok) throw Error('key'); return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: un64((await r.json()).key) });
}
const pack = (s, L) => Promise.all(L.map(async m => [m.at, await seal(...keys(s), JSON.stringify({ t: m.t, b: m.b, n: m.n }))]));
export const upload = async (s, L) => send('/plan', { e: s.endpoint, m: await pack(s, L) });
export const test = async (s, m) => send('/test', { e: s.endpoint, m: (await pack(s, [m]))[0][1] });
export const stop = async s => { await send('/stop', { e: s.endpoint }).catch(() => {}); await s.unsubscribe(); };
