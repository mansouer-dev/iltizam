// العنوان القديم (github.io) كان مشترك مع بقية الأدوات. هالملف ينقل اللي جاه من هناك للعنوان المستقل
(() => {
  if (!location.hostname.endsWith('github.io')) return;
  const NEW = 'https://iltizam.supermansouer.workers.dev/', KEY = 'iltizam'; let S = null; try { S = JSON.parse(localStorage.getItem(KEY)); } catch { /* فاضي */ }
  // نقفل كل شي يخص العنوان القديم: التنبيهات، والملفات المحفوظة
  navigator.serviceWorker?.getRegistration('./').then(async r => { const s = await r?.pushManager?.getSubscription(); await s?.unsubscribe(); await r?.unregister(); }).catch(() => {}); globalThis.caches?.keys().then(L => L.filter(k => k.startsWith('iltizam-')).forEach(k => caches.delete(k))).catch(() => {});
  const items = Array.isArray(S?.items) ? S.items : []; if (!items.length) { localStorage.removeItem(KEY); location.replace(NEW); return; }
  const pack = JSON.stringify({ items, paid: S.paid ?? {}, hour: S.hour }), code = 'iltizam1:' + btoa(String.fromCharCode(...new TextEncoder().encode(pack))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const show = () => { const b = document.querySelector('#moved'); document.querySelectorAll('body > :not(#moved)').forEach(e => { e.hidden = true; }); b.hidden = false; const t = b.querySelector('p'), c = b.querySelector('button'), a = b.querySelector('a'), d = b.querySelectorAll('button')[1]; a.href = NEW;
    c.onclick = async () => { try { await navigator.clipboard.writeText(code); t.textContent = 'انتسخت. افتح العنوان الجديد، واضغط «عندك نسخة؟ الصقها».'; d.hidden = false; } catch { t.textContent = 'ما قدرنا ننسخ من هالمتصفح.'; } }; d.onclick = () => { localStorage.removeItem(KEY); location.replace(NEW); }; };
  window.__moved = true; document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', show) : show();
})();
