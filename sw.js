/* A versão antiga do app guardava os arquivos no aparelho para abrir sem sinal. A vitrine não precisa disso:
   este arquivo só limpa o que ficou guardado e se retira, em quem ainda tem a versão antiga. */
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil((async () => {
  await caches.delete('folego'); // só a deste app: o endereço é dividido com outros sites
  await registration.unregister();
})()));
