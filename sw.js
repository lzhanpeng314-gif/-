const CACHE = 'g851-inline-20261217op';
const CORE = [
  "./",
  "index.html",
  "按年份.html",
  "搜索.html",
  "公式墙.html",
  "错题本.html",
  "收藏.html",
  "考点.html",
  "851-知识库.html",
  "851-考点一页纸.html",
  "记录.html",
  "专项卷.html",
  "qindex.js",
  "navfix.js",
  "ai-common.js",
  "wrong-filter.js",
  "AI-笔记.html",
  "manifest.webmanifest",
  "icon.svg",
  "bg.png"
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function isDoc(req, url) {
  return req.mode === 'navigate'
    || /\/$/.test(url.pathname)
    || /\.html?$/i.test(url.pathname);
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  let url; try { url = new URL(e.request.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  // 页面（导航 / .html / 目录）：网络优先，改完刷新即可见；断网才回缓存兜底
  if (isDoc(e.request, url)) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || caches.match('index.html')))
    );
    return;
  }

  // navfix.js：网络优先。它是返回键的唯一依赖，缓存优先会让「改了却没生效」
  if (/\/navfix\.js$/i.test(url.pathname)) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
    return;
  }

  // 静态资源（图 / js / css）：缓存优先
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (e.request.mode === 'navigate') return caches.match('index.html');
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
