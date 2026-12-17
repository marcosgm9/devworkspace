const CACHE_NAME = 'devworkspace-v8.5-informatic-shell';
const APP_SHELL = [
    './',
    './index.html',
    './style.css',
    './app.js',
    './core.js',
    './manifest.json',
    './icon.svg',
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            // 'reload' evita que la precarga salga de la caché HTTP y
            // guarde una versión antigua de los archivos.
            .then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(key => key.startsWith('devworkspace-') && key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;

    // Network-first para todo el shell (HTML, JS y CSS): la URL final se
    // actualiza sola con cada cambio en main, así que online siempre se
    // sirve la versión nueva y la caché solo es el respaldo offline.
    // Antes era cache-first con un nombre de caché fijo, por lo que
    // app.js/style.css quedaban congelados en la primera versión.
    event.respondWith(
        fetch(request)
            .then(response => {
                if (response && response.ok) {
                    const copy = response.clone();
                    const cacheKey = request.mode === 'navigate' ? './index.html' : request;
                    caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy));
                }
                return response;
            })
            .catch(async () => {
                const cached = await caches.match(request, { ignoreSearch: true });
                if (cached) return cached;
                // Sin conexión: la navegación cae al shell guardado (la app
                // abre offline con los datos locales); un recurso suelto no
                // debe recibir HTML disfrazado, que rompe con error de MIME.
                if (request.mode === 'navigate') return caches.match('./index.html');
                return new Response('Sin conexión', { status: 504, statusText: 'Offline' });
            })
    );
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
            const existing = clients.find(client => 'focus' in client);
            return existing ? existing.focus() : self.clients.openWindow('./');
        })
    );
});
