// NAMI AI — Service Worker v1.0
const CACHE_NAME = 'nami-ai-v1';
const CORE = [
  './nami_ai.html',
  './guide.html',
  './manifest.json',
  './icon.svg',
];
const CDN = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
];

// ── インストール：コアファイルをキャッシュ ──────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

// ── アクティベート：古いキャッシュを削除 ───────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── フェッチ戦略 ───────────────────────────────────
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // 気象庁API → ネットワーク優先（常に最新データを取得）
  if (url.includes('www.jma.go.jp') || url.includes('cartocdn.com')) {
    event.respondWith(
      fetch(event.request)
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // その他 → キャッシュ優先 → なければネットワーク取得＆キャッシュ保存
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.ok && response.type === 'basic') {
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, response.clone());
          });
        }
        return response;
      }).catch(() => {
        // オフライン時のフォールバック
        if (event.request.mode === 'navigate') {
          return caches.match('./nami_ai.html');
        }
      });
    })
  );
});

// ── バックグラウンド同期（将来拡張用） ────────────
self.addEventListener('sync', event => {
  if (event.tag === 'sync-jma') {
    // 将来：バックグラウンドでJMAデータを更新
  }
});

// ── プッシュ通知（将来拡張用） ─────────────────────
self.addEventListener('push', event => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'NAMI AI 波情報', {
      body: data.body ?? '今日の湘南の波情報が更新されました',
      icon: './icon.svg',
      badge: './icon.svg',
      vibrate: [200, 100, 200],
      data: { url: './nami_ai.html' },
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url ?? './nami_ai.html'));
});
