// Helper to dispatch log events
function logToPage(message: string) {
	window.dispatchEvent(new CustomEvent('sw-log', { detail: message }));
	console.log(message);
}

// Register the service worker immediately
if ('serviceWorker' in navigator) {
	logToPage('hooks.client.ts: Starting service worker registration');
	navigator.serviceWorker
		.register('/service-worker.js')
		.then((registration) => {
			logToPage(`✓ SW registered with scope: ${registration.scope}`);
			const state = registration.active?.state || registration.installing?.state || 'unknown';
			logToPage(`✓ SW state: ${state}`);
			
			// Listen for state changes
			if (registration.installing) {
				logToPage('SW is installing...');
				registration.installing.addEventListener('statechange', (e: any) => {
					logToPage(`SW state changed to: ${e.target.state}`);
				});
			}
			
			// Dispatch a custom event when registered
			window.dispatchEvent(new CustomEvent('sw-registered', { detail: registration }));
		})
		.catch((error) => {
			logToPage(`✗ SW registration failed: ${error.message}`);
			console.error('✗ Error details:', error.stack);
		});
} else {
	logToPage('ServiceWorkers not supported');
}
