const CACHE = 'precios-v1';
const STATIC_FILES = ['./', 'index.html', 'style.css', 'search.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(STATIC_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

const networkFirst = async request => {
    const cache = await caches.open(CACHE);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(request, {cache: 'no-store', signal: controller.signal});
        if (response.ok)
            cache.put(request, response.clone());
        return response;
    } catch (error) {
        const cached = await cache.match(request, {ignoreSearch: true});
        if (cached)
            return cached;
        throw error;
    } finally {
        clearTimeout(timer);
    }
};

const staleWhileRevalidate = async request => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    const update = fetch(request).then(response => {
        if (response.ok)
            cache.put(request, response.clone());
        return response;
    }).catch(() => null);
    return cached || (await update) || Response.error();
};

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin)
        return;
    if (url.pathname.endsWith('/prices.txt'))
        event.respondWith(networkFirst(request));
    else
        event.respondWith(staleWhileRevalidate(request));
});
