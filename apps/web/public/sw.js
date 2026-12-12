// Lightweight offline asset cache for HTTPS Web / iPad PWA installs.
// Never intercepts /api/* or non-GET requests; Android Capacitor skips registration.
const CACHE_NAME = 'xiaoan-web-assets-v1.0.1-51';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['./', './index.html', './favicon.png', './manifest.webmanifest']).catch(() => undefined)
    )
  );
  // 不在 install 自动 skipWaiting：等待用户确认顶部热更新条后发送 SKIP_WAITING，避免刷题中途强制重载
});

async function migrateUnchangedHashedAssets() {
  const keys = await caches.keys();
  const oldKeys = keys.filter((k) => k.startsWith('xiaoan-web-assets-') && k !== CACHE_NAME);
  if (oldKeys.length === 0) return;

  // 若可读取新版 offline-manifest.json，仅迁移仍然有效且未变动的哈希资源，避免版本更新清空 29MB 离线包
  let keepPaths = null;
  try {
    const manifestRes = await fetch('./offline-manifest.json', { cache: 'no-store' });
    if (manifestRes.ok) {
      const manifest = await manifestRes.json();
      const valid = new Set();
      for (const group of manifest?.groups ?? []) {
        for (const f of group?.files ?? []) {
          if (typeof f?.path === 'string' && f.path.includes('/assets/')) {
            valid.add(new URL(f.path, self.location.href).pathname);
          }
        }
      }
      if (valid.size > 0) keepPaths = valid;
    }
  } catch {
    keepPaths = null;
  }

  const nextCache = await caches.open(CACHE_NAME);
  for (const oldKey of oldKeys) {
    try {
      const oldCache = await caches.open(oldKey);
      const reqs = await oldCache.keys();
      for (const req of reqs) {
        const pathname = new URL(req.url).pathname;
        if (!pathname.includes('/assets/')) continue;
        if (keepPaths && !keepPaths.has(pathname)) continue;
        const already = await nextCache.match(req);
        if (!already) {
          const hit = await oldCache.match(req);
          if (hit) await nextCache.put(req, hit);
        }
      }
    } catch {
      // 忽略单个旧缓存读取异常
    }
    await caches.delete(oldKey);
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    migrateUnchangedHashedAssets().then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/download')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // offline-manifest.json 走网络优先，确保离线缓存管理器始终读到最新清单
  if (url.pathname.endsWith('/offline-manifest.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  if (url.pathname.includes('/assets/') || /\.(?:png|jpg|svg|webmanifest|js|css|json)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
  }
});
