import { defineConfig } from 'vite';

/** Like the game: one folder of files that runs from any address, also inside a frame. */
export default defineConfig({ base: './', build: { emptyOutDir: true } });
