// يستقبل التنبيه ويعرضه، ويخلي التطبيق يفتح بدون نت
const V = 'iltizam-5', FILES = ['./', 'style.css', 'app.js', 'dues.js', 'list.js', 'remind.js', 'crypt.js', 'push.js', 'link.js', 'cal.js', 'ask.js', 'moved.js', 'app.webmanifest', 'fonts/changa.woff', 'fonts/plex-400.woff', 'fonts/plex-700.woff', 'icon-192.png', 'icon-180.png', 'badge.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('iltizam-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// كل الملفات من نفس النسخة المحفوظة، فما يختلط ملف قديم مع جديد. النسخة الجديدة تتحمل كاملة أول، ثم تحل محلها
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.pathname.startsWith('/cal/')) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { /* رسالة فاضية: نعرض تنبيه عام */ }
  e.waitUntil(Promise.all([self.registration.showNotification(String(d.t || 'عندك موعد قريب').slice(0, 120), { body: String(d.b || 'افتح التطبيق وشف وش عليك.').slice(0, 300), icon: 'icon-192.png', badge: 'badge.png', dir: 'rtl', lang: 'ar', tag: String(d.t || 'due').slice(0, 120) }), self.navigator.setAppBadge?.(Number.isInteger(d.n) && d.n > 0 ? d.n : 1).catch(() => {})])); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus(); return self.clients.openWindow('./'); })()); });
