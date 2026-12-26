/** The bench. Every file in pages/ is a page of its own: `?page=stitches`. */
import { palette } from '@holds/cloth';

export interface Page { size: [number, number]; draw(g: CanvasRenderingContext2D, size: [number, number]): void | Promise<void> }

const pages = import.meta.glob<{ page: Page }>('./pages/*.ts');
const names = Object.fromEntries(Object.entries(pages).map(([file, load]) => [file.replace(/^.*\/|\.ts$/g, ''), load]));
document.body.style.setProperty('--oak', palette.oak);
document.body.style.setProperty('--bone', palette.bone);
document.body.style.setProperty('--sky', palette.sky);

const asked = new URLSearchParams(location.search), name = asked.get('page') ?? 'stitches';
document.querySelector('nav')!.append(...Object.keys(names).map((n) => Object.assign(document.createElement('a'), { href: `?page=${n}`, textContent: n })));
if (asked.has('bare')) document.querySelector('nav')!.remove();

const { page } = await names[name]!();
const canvas = document.createElement('canvas'), ratio = Number(asked.get('ratio')) || devicePixelRatio;
canvas.width = page.size[0] * ratio;
canvas.height = page.size[1] * ratio;
canvas.style.width = `${page.size[0]}px`;
document.querySelector('main')!.append(canvas);
const g = canvas.getContext('2d')!;
g.scale(ratio, ratio);
const from = performance.now();
await page.draw(g, page.size);
g.getImageData(0, 0, 1, 1);
document.title = `${name}: ${Math.round(performance.now() - from)} ms`;
document.documentElement.dataset.done = String(Math.round(performance.now() - from));
