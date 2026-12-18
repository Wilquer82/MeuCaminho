/* Handler de Web Push do Meu Caminho.
   Carregado pelo service worker gerado (workbox.importScripts no
   vite.config.js) para não tocar no cache offline da Bíblia nem nas
   rotas NetworkOnly de devocional/lição. Ao alterar este arquivo,
   suba a versão do importScripts para o SW atualizar. */
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const title = payload.title || 'Meu Caminho de Luz';
  const options = {
    body: payload.body || 'Sua lição do dia te espera.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || 'lembrete-diario',
    data: { url: payload.url || '/' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
