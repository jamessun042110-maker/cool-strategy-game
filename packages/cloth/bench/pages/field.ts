/** A battle in the space Screens gives it. `?mine=reserve`, `?mine=none`, `?phase=eve`, `?ours=leaking&theirs=running`, `?left=gone`, `?from=leaning&t=0.9`, `?bare` names. */
import { drawField } from '@holds/cloth';
import type { FieldScene, Part, View } from '@holds/contracts';
import { view as breath } from '@holds/contracts/canned/battle-breath-four';
import type { Page } from '../main.ts';

type Stance = FieldScene['see'][number]['stance'];
export const page: Page = {
  size: [1256, 616],
  open(main, asked) {
    const size = { w: Number(asked.get('w') ?? 1256), h: Number(asked.get('h') ?? 616) }, sheet = Number(asked.get('sheet') ?? 420), v = breath as View, f = v.scene as FieldScene;
    const mine = asked.has('mine') ? (asked.get('mine') === 'none' ? null : (asked.get('mine') as Part)) : 'middle', saw = (part: Part, side: 'ours' | 'theirs', stance: Stance) => ({ part, side, stance, how: 'saw' as const, asOf: v.now });
    const build = (ours: Stance, theirs: Stance): FieldScene => ({
      ...f, mine, phase: (asked.get('phase') ?? 'day') as FieldScene['phase'],
      see: asked.get('phase') === 'eve' ? (['left', 'middle', 'right', 'reserve'] as const).map((p) => saw(p, 'ours', 'straight')) : [
        ...(['left', 'middle', 'right', 'reserve'] as const).filter((p) => p !== mine).map((p) => (mine === 'reserve' ? saw(p, 'ours', (asked.get(p) ?? 'straight') as Stance) : { ...(f.see.find((s) => s.part === p && s.side === 'ours') ?? { part: p, side: 'ours' as const, stance: 'straight' as const, how: 'told' as const, asOf: v.now - 30 }), how: 'told' as const, ...(asked.has(p) && { stance: asked.get(p) as Stance }) })),
        ...(mine ? [saw(mine, 'ours', ours)] : []), ...(mine && mine !== 'reserve' ? [saw(mine, 'theirs', theirs)] : []),
      ],
    });
    const canvas = document.createElement('canvas'), began = performance.now(), ours = (asked.get('ours') ?? 'leaning') as Stance, theirs = (asked.get('theirs') ?? 'bunching') as Stance;
    main.style.cssText = `position: relative; width: ${size.w}px; height: ${size.h}px`;
    main.append(canvas);
    const from = asked.get('from'), view = { ...v, look: { ...v.look, ground: asked.get('ground') ?? 'ox-red' }, scene: build(ours, theirs) };
    if (from) { let at = 0; const start = performance.now(), stop = Number(asked.get('t') ?? 0) * 1000; performance.now = () => start + at; setTimeout(() => { at = stop; }, 0); }
    const drawn = drawField(canvas, size, view, { room: { left: 0, top: 0, right: size.w - sheet, bottom: size.h }, ...(from && { before: build(from as Stance, theirs) }), ...(asked.has('told') && { ground: { bank: ['middle'], wet: ['right'] } }) });
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    console.log(`${Math.round(performance.now() - began)} ms`);
    if (asked.has('boxes')) for (const s of drawn.spots) {
      const box = document.createElement('div'), name = document.createElement('div');
      box.style.cssText = `position:absolute;left:${s.box.left}px;top:${s.box.top}px;width:${s.box.right - s.box.left}px;height:${s.box.bottom - s.box.top}px;outline:1px solid`;
      name.style.cssText = `position:absolute;left:${s.name[0]}px;top:${s.name[1]}px;transform:translate(${s.align === 'start' ? '0' : '-50%'},-50%);font:16px Vollkorn,serif;color:var(--bone,white)`;
      name.textContent = `${s.side} ${s.part}`;
      main.append(box, name);
    }
    return from ? new Promise((done) => setTimeout(done, 400)) : undefined;
  },
};
