<script lang="ts">
	import type { PageData } from './$types';
	
	let { data }: { data: PageData } = $props();
	
	let permissionStatus = $state<NotificationPermission>('default');
	let installPrompt = $state<any>(null);
	let isInstallable = $state(false);
	let serviceWorkerReady = $state(false);
	let swDebugInfo = $state('Checking...');
	let registrationLogs = $state<string[]>([]);
	let pushSubscribed = $state(false);
	let subscribing = $state(false);

	// Function to add log messages
	function addLog(message: string) {
		registrationLogs = [...registrationLogs, `${new Date().toLocaleTimeString()}: ${message}`];
		console.log(message);
	}

	// Check initial notification permission
	if (typeof window !== 'undefined' && 'Notification' in window) {
		permissionStatus = Notification.permission;
	}

	// Check service worker status with more debugging
	if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
		addLog('ServiceWorker API is available');
		
		// Register the service worker directly here
		addLog('Attempting to register service worker...');
		navigator.serviceWorker
			.register('/service-worker.js')
			.then((registration) => {
				const state = registration.active?.state || registration.installing?.state || registration.waiting?.state || 'unknown';
				addLog(`✓ SW registered! Scope: ${registration.scope}`);
				addLog(`✓ SW state: ${state}`);
				
				// Listen for state changes
				if (registration.installing) {
					addLog('SW is installing...');
					registration.installing.addEventListener('statechange', (e: any) => {
						addLog(`SW state changed to: ${e.target.state}`);
						if (e.target.state === 'activated') {
							serviceWorkerReady = true;
							swDebugInfo = 'Ready!';
						}
					});
				}
				
				if (registration.active) {
					serviceWorkerReady = true;
					swDebugInfo = 'Ready!';
					addLog('SW already active!');
				}
			})
			.catch((error) => {
				addLog(`✗ SW registration failed: ${error.message}`);
			});
		
		// Listen for log events from hooks.client.ts (if it runs)
		window.addEventListener('sw-log', (event: any) => {
			addLog(`[hooks] ${event.detail}`);
		});
		
		const checkServiceWorker = () => {
			// Check immediately if already registered (no parameter = current scope)
			navigator.serviceWorker.getRegistration()
				.then((reg) => {
					if (reg) {
						const state = reg.active?.state || reg.installing?.state || reg.waiting?.state || 'unknown';
						swDebugInfo = `Found: ${state}`;
						addLog(`Registration found, state: ${state}`);
						if (reg.active?.state === 'activated') {
							serviceWorkerReady = true;
							addLog('Service worker is activated!');
						}
					} else {
						swDebugInfo = 'Not registered yet';
						addLog('No registration found yet');
					}
				})
				.catch((error) => {
					swDebugInfo = `GetReg Error: ${error.message}`;
					addLog(`Error getting registration: ${error.message}`);
				});

			// Wait for ready
			navigator.serviceWorker.ready
				.then((reg) => {
					serviceWorkerReady = true;
					swDebugInfo = 'Ready!';
					addLog('Service worker ready event fired!');
				})
				.catch((error) => {
					swDebugInfo = `Ready Error: ${error.message}`;
					addLog(`Service worker ready failed: ${error.message}`);
				});
		};

		// Check immediately
		checkServiceWorker();

		// Listen for registration event from hooks
		window.addEventListener('sw-registered', (event: any) => {
			addLog('Received sw-registered event');
			setTimeout(checkServiceWorker, 100);
		});

		// Listen for state changes
		navigator.serviceWorker.addEventListener('controllerchange', () => {
			addLog('Service worker controller changed');
			serviceWorkerReady = true;
			swDebugInfo = 'Controller changed';
		});
	} else {
		swDebugInfo = 'Not supported';
		addLog('ServiceWorker API not supported in this browser');
	}

	// Listen for the beforeinstallprompt event
	if (typeof window !== 'undefined') {
		window.addEventListener('beforeinstallprompt', (e: any) => {
			e.preventDefault();
			installPrompt = e;
			isInstallable = true;
		});
	}

	async function requestNotificationPermission() {
		if (!('Notification' in window)) {
			alert('This browser does not support notifications');
			return;
		}

		const permission = await Notification.requestPermission();
		permissionStatus = permission;

		if (permission === 'granted') {
			addLog('Notification permission granted');
			// Automatically subscribe to push notifications
			await subscribeToPush();
		}
	}

	// Convert VAPID key from base64 to Uint8Array
	function urlBase64ToUint8Array(base64String: string): Uint8Array {
		const padding = '='.repeat((4 - base64String.length % 4) % 4);
		const base64 = (base64String + padding)
			.replace(/\-/g, '+')
			.replace(/_/g, '/');

		const rawData = window.atob(base64);
		const outputArray = new Uint8Array(rawData.length);

		for (let i = 0; i < rawData.length; ++i) {
			outputArray[i] = rawData.charCodeAt(i);
		}
		return outputArray;
	}

	async function subscribeToPush() {
		if (permissionStatus !== 'granted') {
			alert('Please grant notification permission first');
			return;
		}

		if (!serviceWorkerReady) {
			alert('Service worker is not ready yet');
			return;
		}

		subscribing = true;
		try {
			const registration = await navigator.serviceWorker.ready;
			
			// Check if already subscribed
			let subscription = await registration.pushManager.getSubscription();
			
			if (subscription) {
				addLog('Already subscribed to push notifications');
			} else {
				// Subscribe to push notifications
				const vapidPublicKey = data.vapidPublicKey;
				const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);

				subscription = await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: convertedVapidKey as BufferSource
				});

				addLog('Created new push subscription');
			}

			// Send subscription to server
			const response = await fetch('/api/subscribe', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(subscription)
			});

			if (response.ok) {
				pushSubscribed = true;
				addLog('✓ Subscribed to push notifications on server');
			} else {
				throw new Error('Failed to save subscription on server');
			}
		} catch (error) {
			console.error('Error subscribing to push:', error);
			addLog(`✗ Failed to subscribe: ${error}`);
			alert('Failed to subscribe to push notifications: ' + error);
		} finally {
			subscribing = false;
		}
	}

	async function unsubscribeFromPush() {
		try {
			const registration = await navigator.serviceWorker.ready;
			const subscription = await registration.pushManager.getSubscription();
			
			if (subscription) {
				// Unsubscribe from push
				await subscription.unsubscribe();

				// Remove from server
				await fetch('/api/subscribe', {
					method: 'DELETE',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({ endpoint: subscription.endpoint })
				});

				pushSubscribed = false;
				addLog('✓ Unsubscribed from push notifications');
			}
		} catch (error) {
			console.error('Error unsubscribing:', error);
			addLog(`✗ Failed to unsubscribe: ${error}`);
		}
	}

	async function sendTestPushFromServer() {
		try {
			const response = await fetch('/api/send-notification', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					title: 'Server Push Test',
					body: 'This notification was sent from the server!',
					data: { timestamp: Date.now() }
				})
			});

			const result = await response.json();
			if (result.success) {
				addLog(`✓ Server sent notification to ${result.sent} client(s)`);
			} else {
				addLog(`✗ ${result.message}`);
			}
		} catch (error) {
			console.error('Error sending push from server:', error);
			addLog(`✗ Failed to send: ${error}`);
			alert('Failed to send push notification: ' + error);
		}
	}

	async function checkSubscription() {
		if ('serviceWorker' in navigator && serviceWorkerReady) {
			try {
				const registration = await navigator.serviceWorker.ready;
				const subscription = await registration.pushManager.getSubscription();
				pushSubscribed = !!subscription;
				if (subscription) {
					addLog('Found existing push subscription');
				}
			} catch (error) {
				console.error('Error checking subscription:', error);
			}
		}
	}

	// Check subscription when service worker is ready
	$effect(() => {
		if (serviceWorkerReady) {
			checkSubscription();
		}
	});

	async function sendNotification() {
		if (permissionStatus !== 'granted') {
			alert('Please grant notification permission first');
			return;
		}

		try {
			// Always use service worker for notifications
			if ('serviceWorker' in navigator) {
				const registration = await navigator.serviceWorker.ready;
				await registration.showNotification('Hello from your PWA!', {
					body: 'This is a test notification from your SvelteKit PWA',
					icon: '/icons/icon-192.png',
					badge: '/icons/icon-192.png',
					tag: 'test-notification',
					requireInteraction: false
				});
				console.log('Notification sent via service worker');
			} else {
				alert('Service Worker is not supported in this browser');
			}
		} catch (error) {
			console.error('Error sending notification:', error);
			alert('Failed to send notification: ' + error);
		}
	}

	async function installApp() {
		if (!installPrompt) {
			alert('App is already installed or not installable');
			return;
		}

		installPrompt.prompt();
		const { outcome } = await installPrompt.userChoice;
		console.log(`User response to the install prompt: ${outcome}`);
		
		installPrompt = null;
		isInstallable = false;
	}
</script>

<div class="container">
	<h1>PWA Push Notifications Demo</h1>
	<p>Test out push notifications in your SvelteKit PWA</p>

	<div class="card">
		<h2>Installation</h2>
		<p>Permission status: <strong>{permissionStatus}</strong></p>
		{#if isInstallable}
			<button onclick={installApp}>Install PWA</button>
		{:else}
			<p class="info">App is installed or not installable in this browser</p>
		{/if}
	</div>

	<div class="card">
		<h2>Push Notifications</h2>
		<div class="button-group">
			{#if permissionStatus === 'default'}
				<button onclick={requestNotificationPermission}>Request Permission</button>
			{:else if permissionStatus === 'granted'}
				<button onclick={sendNotification}>Send Local Test Notification</button>
				
				{#if !pushSubscribed}
					<button onclick={subscribeToPush} disabled={subscribing}>
						{subscribing ? 'Subscribing...' : 'Subscribe to Push Notifications'}
					</button>
				{:else}
					<button onclick={sendTestPushFromServer}>Send Push from Server</button>
					<button onclick={unsubscribeFromPush} class="secondary">Unsubscribe</button>
					<p class="success">✓ Subscribed to server push notifications</p>
				{/if}
				
				<p class="success">✓ Notification permission granted</p>
			{:else}
				<p class="error">✗ Notification permission denied</p>
			{/if}
			<p class="info">Service Worker: {serviceWorkerReady ? '✓ Ready' : `⏳ ${swDebugInfo}`}</p>
		</div>
	</div>

	<div class="card">
		<h3>Instructions:</h3>
		<ol>
			<li>Click "Request Permission" to allow notifications</li>
			<li>Click "Subscribe to Push Notifications" to receive server-sent notifications</li>
			<li>Click "Send Push from Server" to trigger a notification to all subscribed clients</li>
			<li>On supported browsers, install the app to your home screen</li>
		</ol>
		<p class="note">
			<strong>Note:</strong> Push notifications work best when the app is installed. 
			iOS Safari has limited support for PWA notifications.
			The "Send Push from Server" button will send notifications to ALL subscribed clients.
		</p>
	</div>

	<div class="card">
		<h3>Debug Log:</h3>
		<div class="debug-log">
			{#if registrationLogs.length === 0}
				<p class="info">No logs yet...</p>
			{:else}
				{#each registrationLogs as log}
					<div class="log-entry">{log}</div>
				{/each}
			{/if}
		</div>
	</div>
</div>

<style>
	.container {
		max-width: 800px;
		margin: 0 auto;
		padding: 2rem;
		font-family: system-ui, -apple-system, sans-serif;
	}

	h1 {
		color: #ff3e00;
		margin-bottom: 0.5rem;
	}

	.card {
		background: #f9f9f9;
		border-radius: 8px;
		padding: 1.5rem;
		margin: 1.5rem 0;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}

	.button-group {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		align-items: flex-start;
	}

	button {
		background: #ff3e00;
		color: white;
		border: none;
		padding: 0.75rem 1.5rem;
		border-radius: 4px;
		font-size: 1rem;
		cursor: pointer;
		transition: background 0.2s;
	}

	button:hover {
		background: #e63900;
	}

	button:active {
		transform: scale(0.98);
	}

	button.secondary {
		background: #6b7280;
	}

	button.secondary:hover {
		background: #4b5563;
	}

	button:disabled {
		background: #9ca3af;
		cursor: not-allowed;
	}

	.success {
		color: #22c55e;
		font-weight: 500;
	}

	.error {
		color: #ef4444;
		font-weight: 500;
	}

	.info {
		color: #6b7280;
		font-style: italic;
	}

	.note {
		color: #6b7280;
		font-size: 0.9rem;
		line-height: 1.6;
	}

	ol {
		line-height: 1.8;
	}

	strong {
		color: #ff3e00;
	}

	.debug-log {
		background: #1e1e1e;
		color: #00ff00;
		padding: 1rem;
		border-radius: 4px;
		font-family: 'Courier New', monospace;
		font-size: 0.85rem;
		max-height: 300px;
		overflow-y: auto;
	}

	.log-entry {
		margin: 0.25rem 0;
		word-break: break-word;
	}
</style>
