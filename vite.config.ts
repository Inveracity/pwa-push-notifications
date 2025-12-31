import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		https: {
			key: readFileSync('.cert/key.pem'),
			cert: readFileSync('.cert/cert.pem')
		},
		host: '0.0.0.0' // Expose to network
	}
});
