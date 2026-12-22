/*
 * 업무시스템 서비스워커 — 🔴 폰 «공유 → 업무시스템» 로 들어온 사진만 받는다(2026-11-03 관리자 "모바일에서 카드내역 보고 공유로 maps 선택 → 바로 보관함에").
 *   안드로이드 크롬에서 업무시스템 를 «앱 설치(홈 화면에 추가)» 하면 공유 목록에 업무시스템 가 뜬다(manifest.webmanifest 의 share_target).
 *   공유 → POST /share-receipt(사진) → 여기서 IndexedDB 에 두고 /receipts/?shared=N 으로 보낸다 → 그 화면이 꺼내 보관함에 올린다(lib/receipt-box.ts takeShared).
 * 🔴 화면 · 자료는 캐시하지 않는다 — 로그아웃 뒤 화면이 남지 않게(_middleware.js 의 no-store 규칙 그대로). 아이폰은 공유 대상이 안 된다(사파리 미지원).
 */
const DB = 'demo-maps-share';
const STORE = 'files';

function openDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { autoIncrement: true }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== self.location.origin || u.pathname.replace(/\/+$/, '') !== '/share-receipt') return;
  e.respondWith((async () => {
    let n = 0;
    try {
      const fd = await e.request.formData();
      const files = fd.getAll('files').filter((f) => f && typeof f === 'object' && 'size' in f && f.size > 0);
      if (files.length) {
        const db = await openDb();
        await new Promise((ok) => {
          const t = db.transaction(STORE, 'readwrite');
          const st = t.objectStore(STORE);
          for (const f of files) { st.add({ name: f.name || 'share', type: f.type || '', blob: f }); n++; }
          t.oncomplete = () => ok();
          t.onerror = () => ok();
        });
      }
    } catch (_e) { /* 못 받았으면 보관함만 연다 */ }
    return Response.redirect(new URL(`/receipts/?shared=${n}`, self.location.origin).href, 303);
  })());
});
