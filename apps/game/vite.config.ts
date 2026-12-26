import { defineConfig } from 'vite';

/** The game is one folder of files that runs from any address, also inside a frame. */
export default defineConfig({ base: './', worker: { format: 'es' }, build: { emptyOutDir: true } });
