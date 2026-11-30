import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: 'examples/demo',
  plugins: [svelte()],
  // Serve the whole repository, including the bundled font files referenced from src/lib.
  server: { fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] } }
});
