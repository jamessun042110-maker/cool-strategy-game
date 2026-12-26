/** Screens owns this file. Until it draws a page of its own, the plain one stands here. After that it stays at `?plain`, because Keel's browser test plays there. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Plain } from './plain/page.tsx';

createRoot(document.getElementById('root')!).render(<StrictMode><Plain /></StrictMode>);
