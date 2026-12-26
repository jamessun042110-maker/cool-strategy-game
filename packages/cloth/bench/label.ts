import type { Camera, Spot } from '@holds/cloth';

/** A place name as real text, the way Screens lays it over the map. */
export function label(main: HTMLElement, s: Spot, text: string, camera: Camera, size: { w: number; h: number }): void {
  const name = Object.assign(document.createElement('span'), { className: `name ${s.name.align}`, textContent: text });
  name.style.left = `${(s.name.x - camera.x) * camera.zoom + size.w / 2}px`;
  name.style.top = `${(s.name.y - camera.y) * camera.zoom + size.h / 2}px`;
  main.append(name);
}
