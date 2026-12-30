// 회원수첩 알림 담당. 앱을 닫아 두어도 push/worker.js가 보낸 알림을 받아 띄운다.
// 화면 파일은 저장해 두지 않는다(항상 최신 화면이 열리게).
const BOX = 'lions-push'; // index.html과 같이 쓰는 보관함: keys(공지 제목을 푸는 키), open(알림을 눌러 열 공지)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  // 예전 버전이 저장해 둔 화면 파일을 지운다
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n !== BOX).map(n => caches.delete(n)))));
  self.clients.claim();
});

const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function openMessage({ k, d }) {
  const keys = await (await (await caches.open(BOX)).match('keys')).json();
  const key = await crypto.subtle.importKey('raw', unb64(keys[k]), 'AES-GCM', false, ['decrypt']);
  const buf = unb64(d);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, key, buf.subarray(12))));
}

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    // 풀지 못해도 알림은 꼭 띄운다(아이폰은 알림을 안 띄우면 받기가 취소된다)
    let id = '', title = '새 공지가 올라왔습니다';
    try { ({ id, title } = await openMessage(event.data.json())); } catch (e) {}
    await self.registration.showNotification('부산라이온스클럽 공지', {
      body: title, icon: 'photo/icon-192.png', badge: 'photo/badge.png', lang: 'ko',
      tag: 'notice-' + id, renotify: true, vibrate: [200, 100, 200], data: { id }
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    // 주소에 붙여 넘기면 아이폰에서 첫 화면만 열리는 일이 있어, 보관함에 적어 두고 앱이 꺼내 보게 한다
    const box = await caches.open(BOX);
    await box.put('open', new Response(JSON.stringify({ id: event.notification.data?.id || '', at: Date.now() })));
    const home = self.registration.scope;
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.url.startsWith(home));
    const win = wins.find(c => c.focused) || wins[0];
    if (win) {
      // 앞으로 꺼내지 못해도(아이폰에서 가끔) 공지는 열리도록 먼저 알려 둔다
      win.postMessage('open-notice');
      try { await win.focus(); return; } catch (e) {}
    }
    await self.clients.openWindow(home + '#app');
  })());
});
