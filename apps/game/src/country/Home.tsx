/** The page you are on most of the time: your country and its borders, what needs you, what you can count on, and time. */
import { useState, type ReactNode } from 'react';
import type { Matter, View } from '@holds/contracts';
import { toAct } from '../game/draft.ts';
import { closeLeaf, commit, openLeaf, usePage, useView } from '../game/store.ts';
import { plain } from '../plainly.ts';
import { face, goesOn, nameOf, typeset, untilWhen } from '../say.ts';
import { HOME, STOCK, cap } from '../words.ts';
import { Portrait } from '../table/Face.tsx';
import { Meanwhile } from '../table/regions.tsx';
import { Stands } from '../table/Talk.tsx';
import { Country, useMap } from './Country.tsx';
import { lay } from './lay.ts';
import { Land } from './Land.tsx';
import { Num } from './Num.tsx';
import { heldIn, home, landId, landOf, SEAT, YOU } from './world.ts';

const SHOWN = 3;
interface Pin { n: number; m: Matter; land: string }
const pinned = (all: readonly Matter[]): Pin[] => all.flatMap((m, i) => { const land = m.at ? landId(m.at) : ''; return landOf(land) ? [{ n: i + 1, m, land }] : []; });
/** The names of your own lands, and the number of each matter in the land where it happens. Nothing lies on anything else. */
function Over({ names, pins }: { names: readonly string[]; pins: readonly Pin[] }) {
  const on = useMap();
  if (!on) return null;
  const { spots, words } = lay(on.map, names, pins.map((p) => p.land), (id) => landOf(id)!.name.length, SEAT);
  return (
    <>
      {words.map(({ id, at }) => <span key={id} className="land-name" style={{ left: at[0], top: at[1] }}>{landOf(id)!.name}</span>)}
      {pins.map(({ n, m }, i) => <span key={m.about} className="stands-at over" style={{ left: spots[i]![0], top: spots[i]![1] }}><button type="button" className="pin" aria-label={`${n}. ${m.line.text}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>{n}</button></span>)}
    </>
  );
}

/** The country at the left, words at the right. What stands at the right changes, and the map stays where it is. */
export function HomePage({ leaf, children }: { leaf: ReactNode; children?: ReactNode }) {
  const v = useView(), open = usePage((p) => p.leaf), [whole, setWhole] = useState(false);
  const land = open?.kind === 'place' ? landId(open.id) : null, matters = v.matters.slice(0, SHOWN), mine = heldIn(v).filter((l) => l.whose === YOU);
  return (
    <div className="two land">
      <Country v={v} frame={whole ? () => 'all' : home(v)} pressed={land} onPress={(id) => openLeaf({ kind: 'place', id: `l:${id}` })}>
        <Over names={whole ? [] : mine.map((l) => l.id)} pins={pinned(matters)} />
        <button type="button" className="word whole" onClick={() => setWhole(!whole)}>{whole ? HOME.near : HOME.whole}</button>
      </Country>
      <div className="words">{children ?? (land && open?.kind === 'place' ? <Land id={open.id} /> : leaf ?? <Today v={v} />)}</div>
    </div>
  );
}

/** What you read before you decide what to do next: the day, what needs you, and what you have. */
function Today({ v }: { v: View }) {
  const { plainly } = plain(v), matters = v.matters.slice(0, SHOWN), more = v.matters.length - matters.length;
  return (
    <section className="day-page" aria-labelledby="day">
      <h1 id="day" tabIndex={-1}><Num text={HOME.title(v)} /></h1>
      <p className="sub">{HOME.grass(v.now)}</p>
      {plainly && (plainly.means || plainly.came) && <div className="today"><Stands v={v} /></div>}
      <h2>{matters.length > 0 ? HOME.need(v.matters.length) : HOME.nothing}</h2>
      {matters.length === 0 && <p>{HOME.quiet}</p>}
      <ol className="needs">{matters.map((m, i) => <Need key={m.about} v={v} m={m} n={i + 1} />)}</ol>
      {more > 0 && <button type="button" className="word" onClick={() => openLeaf({ kind: 'day', at: v.now })}>{HOME.more(more)}</button>}
      <Meanwhile />
      <Counted v={v} />
      <Pass v={v} />
    </section>
  );
}
function Need({ v, m, n }: { v: View; m: Matter; n: number }) {
  const who = m.line.who ?? m.nearest, then = v.strip.find((p) => p.label.fact === m.about && p.at >= v.now && p.label.text !== m.line.text);
  const else0 = then ? (/\b(unless|if you)\b/i.test(then.label.text) ? then.label.text : `${HOME.else} ${goesOn(v, then.label.text)}`) : m.nearest ? HOME.nearest(nameOf(v, m.nearest)) : '';
  return (
    <li>
      <button type="button" className="need" onClick={() => openLeaf({ kind: 'matter', id: m.about })}>
        <Portrait face={who ? face(v, who) : null} w={76} h={92} venue="hall" loose />
        <span><b>{typeset(m.line.text)}</b><small>{[m.due ? HOME.until(untilWhen(v, m.due.value).replace(/^until /, '')) : '', else0].filter(Boolean).join(' ')}</small></span>
        <em className="pin" aria-hidden="true">{n}</em>
      </button>
    </li>
  );
}
function Counted({ v }: { v: View }) {
  const own = plain(v).counts, list = own ?? Object.entries(STOCK).flatMap(([s, w]) => { const c = v.stocks[s as keyof typeof STOCK]; return c ? [{ n: c.value.toLocaleString('en-GB'), of: w.name.toLowerCase() }] : []; });
  if (list.length === 0) return null;
  return <><h2>{HOME.counts}</h2><dl className="have">{list.map((c) => <div key={c.of} className={'low' in c && c.low ? 'low' : undefined}><dt>{c.n}</dt><dd>{c.of}</dd></div>)}</dl></>;
}
/** One press lets time run until somebody needs you. */
function Pass({ v }: { v: View }) {
  const doing = usePage((p) => p.doing !== null), form = v.can.find((f) => f.verb === 'wait' && !f.blocked), blocked = v.can.find((f) => f.verb === 'wait' && f.blocked)?.blocked;
  const go = () => { if (!form) return; const last = form.untils?.filter((u) => typeof u !== 'number')[0] ?? form.untils?.at(-1); void commit(toAct(v, form, { parts: {}, ...(last === undefined || last === null ? {} : { until: last }) })); };
  return (
    <div className="pass">
      <button type="button" className="commit" disabled={doing || !form} onClick={go}>{HOME.pass}</button>
      {blocked ? <p>{blocked.text}</p> : <p>{HOME.called}. {form && <button type="button" className="word" onClick={() => openLeaf({ kind: 'wait' })}>{HOME.day}</button>}</p>}
    </div>
  );
}
export const backWords = (v: View): string => HOME.back(Math.min(v.matters.length, 99));
export function BackToDay({ v }: { v: View }) {
  return <button type="button" className="word back" onClick={closeLeaf}>← {cap(backWords(v))}</button>;
}
