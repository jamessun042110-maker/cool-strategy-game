/** Your camp, and everybody who lives and works there. Press a place and you go there. Beside it stands what only you can settle, and what you have. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { drawCamp, type CampKind, type CampSpot, type CampView } from '@holds/cloth';
import type { Form, Matter, PlaceId, View } from '@holds/contracts';
import { noteError } from '../game/clicks.ts';
import { monthOf } from '../game/time.ts';
import { closeLeaf, openLeaf, useDesk, usePage, useView } from '../game/store.ts';
import type { CampSight } from '../plainly.ts';
import { campOf } from './known.ts';
import { typeset } from '../say.ts';
import { useFineness } from '../style/grow.ts';
import { doIt } from '../table/bits.tsx';
import { useRoom } from '../scene/Scene.tsx';
import { CAMP } from '../words.ts';
import { Need } from './Home.tsx';
import { Num } from './Num.tsx';
import { SEAT } from './world.ts';

const wayTo = (v: View, place: PlaceId): Form | undefined => v.can.find((f) => (f.verb === 'see' || f.verb === 'go') && !f.blocked && f.at === place);
/** What stands in the camp on the first day, until the View says it. */
const FIRST: readonly [CampKind, number, 0 | 1 | 2 | 3][] = [['khan', 80, 2], ['felt', 72, 2], ['families', 100, 2], ['smiths', 45, 1], ['bows', 27, 1], ['stores', 0, 1], ['horses', 20, 2]];
const sightsOf = (v: View): CampSight[] => campOf(v)?.places ?? FIRST.map(([kind, tents, stock]) => ({ id: `${SEAT}/${kind}` as PlaceId, kind, tents, busy: 1, stock, name: CAMP.places[kind], now: null }));
/** The plan on which Cloth draws the camp, and where on it lies what has no tents of its own. */
const PLAN = { w: 850, h: 640 }, SPOTS: Record<string, readonly [number, number]> = { tent: [430, 236], chief: [170, 470], 'chief-camp': [170, 470], edge: [712, 430], 'camp-edge': [712, 430], ford: [520, 560], river: [520, 560], outside: [430, 440] };
/** Where a place of the camp lies on a page of this size. */
function onPage(size: { w: number; h: number }, at: readonly [number, number]): { left: number; top: number } {
  const k = Math.min(size.w / PLAN.w, size.h / PLAN.h);
  return { left: (size.w - PLAN.w * k) / 2 + at[0] * k, top: size.h - (PLAN.h - at[1]) * k };
}
let last: { key: string; canvas: HTMLCanvasElement; spots: CampSpot[] } | null = null;

/** The sewn camp. By day every place has its name and can be pressed, and at night only the numbers stand in the dark. */
export function CampPicture({ v, numbers, night = false }: { v: View; numbers: readonly { n: number; m: Matter }[]; night?: boolean }) {
  const sights = sightsOf(v), [ref, size] = useRoom(), slot = useRef<HTMLDivElement>(null), [spots, setSpots] = useState<CampSpot[]>([]), fine = useFineness(), words = useDesk().settings.plain, doing = usePage((p) => p.doing !== null);
  const month = (monthOf(v.now) + 1) % 12 + 1, places = sights.map(({ id, kind, tents, busy, stock }) => ({ id, kind, tents, ...(busy === undefined ? {} : { busy }), ...(stock === undefined ? {} : { stock }) })), key = size ? JSON.stringify([size, places, month, fine]) : '';
  useLayoutEffect(() => {
    if (!size) return;
    try {
      if (last?.key !== key) { const canvas = document.createElement('canvas'), view: CampView = { size, ground: 'alder', places, month }; last = { key, canvas, spots: drawCamp(canvas, view) }; }
      slot.current?.replaceChildren(...(words ? [] : [last.canvas]));
      setSpots(last.spots);
    } catch (e) { noteError(e, true); }
  }, [key, words]);
  const stands = (m: Matter): string => m.at!.replace(/^.*\//, '');
  return (
    <div className={`country${night ? ' by-night' : ''}`} ref={ref}>
      <div className="sewn" ref={slot} aria-hidden="true" />{night && <i className="dark" aria-hidden="true" />}<i className="edge" aria-hidden="true" />
      {spots.map((s) => {
        const p = sights.find((x) => x.id === s.id)!, way = wayTo(v, p.id), n = numbers.find(({ m }) => m.at === p.id)?.n;
        return (
          <button key={s.id} type="button" className="spot" disabled={doing || !way} style={{ left: s.x, top: s.y, width: s.w, height: s.h, '--name-x': `${s.label[0] - s.x}px`, '--name-y': `${s.label[1] - s.y}px`, '--name-wide': `${s.wide}px` } as CSSProperties} onClick={() => way && doIt(v, way)}>
            <span className="around"><b>{n !== undefined && <em className="pin">{n}</em>}{typeset(p.name)}</b>{p.now && <span>{typeset(p.now)}</span>}</span>
          </button>
        );
      })}
      {size && numbers.filter(({ m }) => !sights.some((p) => p.id === m.at)).map(({ n, m }) => { const at = SPOTS[stands(m)]; return at && <span key={m.about} className="stands-at over" style={onPage(size, at)}><button type="button" className="pin" aria-label={`${n}. ${m.line.text}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>{n}</button></span>; })}
    </div>
  );
}
/** Is this matter settled in the camp or beside it? */
export const inCamp = (m: Matter): boolean => m.at !== null && /^l:[^/]+\//.test(m.at);

export function CampPage() {
  const v = useView(), camp = campOf(v)!, matters = v.matters.filter(inCamp).map((m, i) => ({ n: i + 1, m }));
  return (
    <div className="two land camp">
      <CampPicture v={v} numbers={matters} />
      <section className="words" aria-labelledby="camp">
        <h1 id="camp" tabIndex={-1}>{camp.title}</h1>
        <p className="sub">{camp.sub}</p>
        {matters.length > 0 ? <><h2>{CAMP.settle(matters.length)}</h2><ol className="needs">{matters.map(({ m, n }) => <Need key={m.about} v={v} m={m} n={n} bare />)}</ol></> : <p>{CAMP.quiet}</p>}
        {camp.others && camp.others.length > 0 && <><h2>{CAMP.others}</h2><ul className="others">{camp.others.map((p) => { const way = wayTo(v, p.id); return <li key={p.id}><button type="button" className="chip" title={p.now ?? undefined} disabled={!way} onClick={() => way && doIt(v, way)}>{typeset(p.name)}</button></li>; })}</ul></>}
        <h2>{CAMP.have}</h2>
        <table className="has"><tbody>{camp.have.map((h) => <tr key={h.of} className={h.low ? 'low' : undefined}><th scope="row"><Num text={h.n} /></th><td>{h.of}</td><td>{h.says}</td></tr>)}</tbody></table>
        {camp.counted && <p className="counted">{camp.counted}</p>}
        <button type="button" className="word back" onClick={closeLeaf}>← {CAMP.map}</button>
      </section>
    </div>
  );
}
