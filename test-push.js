#!/usr/bin/env node

/**
 * Test script to send push notifications from the command line
 * Usage: node test-push.js [title] [body]
 */

const title = process.argv[2] || 'Test Notification';
const body = process.argv[3] || 'This is a test push notification from the server';

const API_URL = process.env.API_URL || 'http://localhost:5173';

async function sendNotification() {
	try {
		console.log('Sending push notification...');
		console.log('Title:', title);
		console.log('Body:', body);
		console.log('');

		const response = await fetch(`${API_URL}/api/send-notification`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				title,
				body,
				data: {
					timestamp: Date.now(),
					source: 'cli'
				}
			})
		});

		const result = await response.json();

		if (result.success) {
			console.log('✓ Success!');
			console.log(`  - Sent to: ${result.sent} client(s)`);
			console.log(`  - Failed: ${result.failed}`);
			console.log(`  - Total subscriptions: ${result.total}`);
		} else {
			console.error('✗ Failed:', result.message);
			process.exit(1);
		}
	} catch (error) {
		console.error('✗ Error:', error.message);
		process.exit(1);
	}
}

async function getSubscriptionCount() {
	try {
		const response = await fetch(`${API_URL}/api/send-notification`);
		const result = await response.json();
		console.log(`Current subscriptions: ${result.subscriptionCount}`);
	} catch (error) {
		console.error('Could not fetch subscription count:', error.message);
	}
}

// Get subscription count first, then send notification
getSubscriptionCount()
	.then(() => sendNotification())
	.catch(console.error);
