// Simple in-memory storage for push subscriptions
// In production, you'd want to use a database

export type PushSubscriptionData = {
	endpoint: string;
	keys: {
		p256dh: string;
		auth: string;
	};
};

const subscriptions = new Map<string, PushSubscriptionData>();

export function addSubscription(subscription: PushSubscriptionData): void {
	subscriptions.set(subscription.endpoint, subscription);
	console.log(`Added subscription. Total: ${subscriptions.size}`);
}

export function removeSubscription(endpoint: string): boolean {
	const deleted = subscriptions.delete(endpoint);
	console.log(`Removed subscription. Total: ${subscriptions.size}`);
	return deleted;
}

export function getAllSubscriptions(): PushSubscriptionData[] {
	return Array.from(subscriptions.values());
}

export function getSubscriptionCount(): number {
	return subscriptions.size;
}
