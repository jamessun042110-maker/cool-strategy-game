/** Opens the game. The plain page of the kernel stays at `?plain`, because Keel's browser test plays there. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
if (new URLSearchParams(location.search).has('plain')) {
  const { Plain } = await import('./plain/page.tsx');
  root.render(<StrictMode><Plain /></StrictMode>);
} else {
  const { open } = await import('./open.tsx');
  open(root);
}
