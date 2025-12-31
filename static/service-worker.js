const CACHE_NAME = 'pwa-test-v1';

// Install event - cache essential assets
self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME).then((cache) => {
			return cache.addAll([
				'/',
				'/manifest.json'
			]);
		})
	);
	// Activate immediately
	self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys().then((cacheNames) => {
			return Promise.all(
				cacheNames.map((cacheName) => {
					if (cacheName !== CACHE_NAME) {
						return caches.delete(cacheName);
					}
				})
			);
		})
	);
	// Take control of all pages immediately
	self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
	// Skip non-GET requests
	if (event.request.method !== 'GET') return;

	event.respondWith(
		caches.match(event.request).then((response) => {
			// Return cached version or fetch from network
			return response || fetch(event.request).then((fetchResponse) => {
				// Cache successful responses
				return caches.open(CACHE_NAME).then((cache) => {
					cache.put(event.request, fetchResponse.clone());
					return fetchResponse;
				});
			});
		}).catch(() => {
			// Return a custom offline page if available
			return caches.match('/');
		})
	);
});

// Push notification event
self.addEventListener('push', (event) => {
	let notificationData = {
		title: 'PWA Test',
		body: 'New notification',
		icon: '/icons/icon-192.png',
		badge: '/icons/icon-192.png',
		vibrate: [200, 100, 200],
		tag: 'notification',
		requireInteraction: false,
		data: {}
	};

	// Parse the push event data if available
	if (event.data) {
		try {
			const data = event.data.json();
			notificationData = { ...notificationData, ...data };
		} catch (e) {
			notificationData.body = event.data.text();
		}
	}

	event.waitUntil(
		self.registration.showNotification(notificationData.title, {
			body: notificationData.body,
			icon: notificationData.icon,
			badge: notificationData.badge,
			vibrate: notificationData.vibrate,
			tag: notificationData.tag,
			requireInteraction: notificationData.requireInteraction,
			data: notificationData.data
		})
	);
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
	event.notification.close();

	event.waitUntil(
		self.clients.openWindow('/')
	);
});
