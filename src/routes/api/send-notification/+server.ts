import { json } from '@sveltejs/kit';
import webpush from 'web-push';
import { getAllSubscriptions, getSubscriptionCount } from '$lib/pushSubscriptions';
import type { RequestHandler } from './$types';
import { 
	VAPID_PUBLIC_KEY, 
	VAPID_PRIVATE_KEY, 
	VAPID_SUBJECT 
} from '$env/static/private';

// Configure web-push with VAPID keys
webpush.setVapidDetails(
	VAPID_SUBJECT || 'mailto:admin@example.com',
	VAPID_PUBLIC_KEY,
	VAPID_PRIVATE_KEY
);

export const POST: RequestHandler = async ({ request }) => {
	try {
		const { title, body, data } = await request.json();

		// Get all subscriptions
		const subscriptions = getAllSubscriptions();

		if (subscriptions.length === 0) {
			return json({ 
				success: false,
				message: 'No subscriptions available',
				sent: 0,
				failed: 0
			});
		}

		// Prepare notification payload
		const notificationPayload = JSON.stringify({
			title: title || 'PWA Test Notification',
			body: body || 'This is a push notification from the server',
			icon: '/icons/icon-192.png',
			badge: '/icons/icon-192.png',
			data: data || {}
		});

		// Send notifications to all subscriptions
		const results = await Promise.allSettled(
			subscriptions.map(subscription =>
				webpush.sendNotification(subscription, notificationPayload)
			)
		);

		// Count successes and failures
		const sent = results.filter(r => r.status === 'fulfilled').length;
		const failed = results.filter(r => r.status === 'rejected').length;

		console.log(`Sent ${sent} notifications, ${failed} failed`);

		return json({
			success: true,
			message: `Notification sent to ${sent} client(s)`,
			sent,
			failed,
			total: subscriptions.length
		});
	} catch (error) {
		console.error('Error sending push notification:', error);
		return json({ 
			error: 'Failed to send push notification',
			details: error instanceof Error ? error.message : 'Unknown error'
		}, { status: 500 });
	}
};

export const GET: RequestHandler = async () => {
	// Get count of active subscriptions
	const count = getSubscriptionCount();
	
	return json({
		subscriptionCount: count,
		message: `There are ${count} active subscription(s)`
	});
};
