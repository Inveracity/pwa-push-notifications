import { json } from '@sveltejs/kit';
import { addSubscription, removeSubscription } from '$lib/pushSubscriptions';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const subscription = await request.json();
		
		// Validate subscription object
		if (!subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
			return json({ error: 'Invalid subscription object' }, { status: 400 });
		}

		addSubscription(subscription);

		return json({ 
			success: true,
			message: 'Subscription added successfully' 
		});
	} catch (error) {
		console.error('Error adding subscription:', error);
		return json({ error: 'Failed to add subscription' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ request }) => {
	try {
		const { endpoint } = await request.json();
		
		if (!endpoint) {
			return json({ error: 'Endpoint is required' }, { status: 400 });
		}

		const removed = removeSubscription(endpoint);

		return json({ 
			success: removed,
			message: removed ? 'Subscription removed successfully' : 'Subscription not found' 
		});
	} catch (error) {
		console.error('Error removing subscription:', error);
		return json({ error: 'Failed to remove subscription' }, { status: 500 });
	}
};
