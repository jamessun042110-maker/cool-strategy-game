/** Styles, faults and fonts first, then the page, then whatever stood here last time. */
import { StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { App } from './App.tsx';
import { noteError, watchClicks } from './game/clicks.ts';
import { hold, letGo, watchFonts } from './game/settled.ts';
import { start } from './game/store.ts';
import { growing } from './style/grow.ts';
import { threads } from './style/threads.ts';
import './style/fonts.css';
import './style/page.css';
import './style/leaf.css';
import './style/scenes.css';
import './style/two.css';
import './style/country.css';
import './table/lamp.css';

export function open(root: Root): void {
  threads();
  growing();
  watchClicks();
  watchFonts();
  root.render(<StrictMode><App /></StrictMode>);
  hold('start');
  start().catch((e: unknown) => noteError(e, true)).finally(() => letGo('start'));
}
