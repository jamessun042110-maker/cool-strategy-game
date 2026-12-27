import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { palette } from '@holds/cloth';
import type { Mind } from '../stage.ts';
import { Lab } from './lab.tsx';
import '@fontsource/vollkorn/latin-400.css';
import '@fontsource/vollkorn/latin-400-italic.css';
import '@fontsource/vollkorn/latin-600.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './lab.css';

/** `note` stands above everything, if what answers is not the mind of the game. */
export function open(mindOf: () => Mind, note: string | null): void {
  for (const name of ['birch', 'ink', 'grey', 'ox-red', 'deep-woad', 'bone', 'oak'] as const) document.documentElement.style.setProperty(`--${name}`, palette[name]);
  createRoot(document.getElementById('root')!).render(<StrictMode><Lab mindOf={mindOf} note={note} /></StrictMode>);
}
