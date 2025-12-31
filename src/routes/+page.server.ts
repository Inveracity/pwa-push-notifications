import type { PageServerLoad } from './$types';
import { VAPID_PUBLIC_KEY } from '$env/static/private';

export const load: PageServerLoad = async () => {
	return {
		vapidPublicKey: VAPID_PUBLIC_KEY
	};
};
