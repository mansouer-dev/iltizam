// التشفير المشترك بين الجوال والسيرفر
export const enc = s => new TextEncoder().encode(s), join = (...L) => { const o = new Uint8Array(L.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of L) { o.set(a, i); i += a.length; } return o; };
export const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

// رسالة تنبيه مشفّرة بمفتاح الجوال (RFC 8291). كل الرسائل بطول واحد، فحتى طولها ما يقول شي
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIZE = 640;
export async function seal(p256dh, auth, text) {
  let t = enc(text); while (t.length > SIZE) { text = text.slice(0, -4); t = enc(text); }
  const salt = crypto.getRandomValues(new Uint8Array(16)), kp = await crypto.subtle.generateKey(EC, true, ['deriveBits']), me = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)), you = await crypto.subtle.importKey('raw', p256dh, EC, false, []);
  const ikm = await hkdf(auth, new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: you }, kp.privateKey, 256)), join(enc('WebPush: info\0'), p256dh, me), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(salt, ikm, enc('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(t, Uint8Array.of(2), new Uint8Array(SIZE - t.length))));
  return b64(join(salt, Uint8Array.of(0, 0, 16, 0, me.length), me, body));
}

// رابط الربط: 32 بايت عشوائية يولدها الجوال. رقم الصندوق بالسيرفر ومفتاح القائمة ينحسبون منه، والسيرفر ما يحفظه
const print = async s => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc(s))));
export const newToken = () => b64(crypto.getRandomValues(new Uint8Array(32))), boxOf = t => print('iltizam box ' + t);
// التقويم له مفتاح لحاله، وسر ثاني للتعديل. فاللي معه رابط التقويم يقرا بس
export const calOf = t => print('iltizam cal ' + t), proofOf = w => print('iltizam cal key ' + w);
const keyOf = async t => crypto.subtle.importKey('raw', await hkdf(new Uint8Array(0), un64(t), enc('iltizam list'), 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
export const lock = async (t, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(t), enc(JSON.stringify(o)))))); };
export const unlock = async (t, s) => { const b = un64(s); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await keyOf(t), b.slice(12)))); };
