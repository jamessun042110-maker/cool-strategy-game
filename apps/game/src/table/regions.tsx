/** The regions round the map. They never move. One that has held nothing yet is bare oak without a frame. */
import { useEffect, useRef, useState } from 'react';
import type { Line, Minute, PersonId, Picture, Stock, View } from '@holds/contracts';
import { sewn } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { openLeaf, useDesk, usePage, useView } from '../game/store.ts';
import { DAY, MEANWHILE, PICTURES, STRIP_DAYS, STRIP_DAYS_RUN, YEAR } from '../numbers.ts';
import { dayOf, isNight, partOfDay } from '../game/time.ts';
import { fullName, nameOf, pose, source } from '../say.ts';
import { CORNER, DOOR, FOOT, HAND, MEAN, REGION, STOCK, STRIP, TABLE, YEAR as yearWord, cap, dayNumber, lamp, moment, season, theDay, when } from '../words.ts';
import { Portrait, lookOf } from './Face.tsx';
import { Said } from './bits.tsx';

/** Seats and the visitor have two sizes, one for each size of window. */
export function useLarge(): boolean {
  const ask = '(min-width: 1440px) and (min-height: 900px)';
  const [large, setLarge] = useState(() => matchMedia(ask).matches);
  useEffect(() => { const m = matchMedia(ask), on = () => setLarge(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return large;
}

export function Table() {
  const v = useView(), large = useLarge(), { entered } = useDesk();
  /** Pointing at somebody also shows whom they look at: that name turns bright. */
  const [pointed, setPointed] = useState<PersonId | null>(null), seen = v.table.find((f) => f?.id === pointed)?.bearing.at ?? null;
  const speaker = v.scene.kind === 'meeting' ? v.scene.who[0] ?? null : null;
  const [w, h] = large ? [170, 202] : [152, 152];
  return (
    <section className="table" aria-label={REGION.table}>
      <ol>
        {v.table.map((f, i) => {
          if (!f && !entered.includes(`seat-${i}`)) return null;
          return (
            <li key={i} style={{ width: w }}>
              {f ? (
                <button type="button" className={`seat${seen === f.id ? ' seen' : ''}`} onPointerEnter={() => setPointed(f.id)} onPointerLeave={() => setPointed(null)} onFocus={() => setPointed(f.id)} onBlur={() => setPointed(null)} data-seat={i + 1} aria-label={`${fullName(v, f.id)}, ${pose(v, f.id)}`} onClick={() => openLeaf({ kind: 'person', id: f.id })}>
                  <Portrait face={f} w={w} h={h} venue={v.scene.kind === 'meeting' ? v.scene.venue : 'hall'} look={lookOf(v, f, i, speaker)} />
                  <b>{f.name}</b><em>{pose(v, f.id)}</em>
                </button>
              ) : <div className="seat empty"><Portrait face={null} w={w} h={h} venue="hall" /><em>{TABLE.empty}</em></div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const LEVEL = { morning: 4, midday: 3, afternoon: 2, evening: 1, night: 2, late: 1 } as const;
export function Lamp({ after }: { after?: number }) {
  const v = useView();
  const part = partOfDay(v.now), quiet = v.gear === 'run';
  const spent = quiet ? v.can.find((f) => f.verb === 'see' && f.blocked)?.blocked : undefined;
  const free = !spent || v.can.some((f) => f.verb === 'see' && !f.blocked);
  const night = isNight(v.now);
  return (
    <section className="lamp" aria-label={REGION.lamp} data-level={quiet ? 'quiet' : night ? `night-${LEVEL[part]}` : LEVEL[part]} data-after={after}>
      <div className="flame" aria-hidden="true"><i /></div>
      <p>{lamp(v, free ? 'free' : 'spent', spent?.text)}</p>
    </section>
  );
}

export function Tallies() {
  const v = useView(), { entered } = useDesk();
  if (!entered.includes('tallies')) return <div className="tallies bare" />;
  return (
    <section className="tallies" aria-label={REGION.tallies}>
      {(Object.keys(STOCK) as Stock[]).map((s) => <Tally key={s} v={v} s={s} />)}
    </section>
  );
}
function Tally({ v, s }: { v: View; s: Stock }) {
  const c = v.stocks[s];
  if (!c) return null;
  const notches = Math.max(1, Math.min(14, Math.round(Math.sqrt(c.value) / (s === 'grain' ? 4 : 2))));
  return (
    <div className="tally" tabIndex={0} role="img" aria-label={`${STOCK[s].name}, ${STOCK[s].of(c.value)}. ${source(v, c)}`}>
      <b>{STOCK[s].name}</b><span className="stick" aria-hidden="true">{Array.from({ length: notches }, (_, i) => <i key={i} />)}</span>
      <span>{c.value}</span>
      <span className="tag" aria-hidden="true">{STOCK[s].name}, {STOCK[s].of(c.value)}. {source(v, c)}</span>
    </div>
  );
}

/** What has stood on the map already. In a hall only what is new since then is worth the room. */
const stood = new Set<string>();
const lineKey = (l: Line) => `${l.at}|${l.who}|${l.text}`;
export function Meanwhile({ fresh = false }: { fresh?: boolean }) {
  const v = useView();
  const lines = v.meanwhile.filter((l) => !fresh || (!stood.has(lineKey(l)) && dayOf(l.at ?? v.now) === dayOf(v.now))).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  // Three lines if they are short, two if they are not, so that the cloth above them stays in sight.
  const shown = lines.slice(0, lines.slice(0, MEANWHILE).reduce((n, l) => n + l.text.length + 12, 0) > MEANWHILE * 72 ? MEANWHILE - 1 : MEANWHILE);
  useEffect(() => { if (!fresh) for (const l of v.meanwhile) stood.add(lineKey(l)); }, [v, fresh]);
  if (lines.length === 0) return null;
  return (
    <section className="meanwhile" aria-label={REGION.meanwhile}>
      <div className="lines">{shown.map((l, i) => <Said key={`${l.at}${l.text}${i}`} v={v} line={l} day={dayOf(l.at ?? v.now) !== dayOf(v.now)} />)}</div>
      {lines.length > (fresh ? shown.length : 1) && <button type="button" className="word" onClick={() => openLeaf({ kind: 'said', only: 'meanwhile' })}>{MEAN.earlier}</button>}
    </section>
  );
}

export function Door() {
  const v = useView(), { entered } = useDesk(), large = useLarge();
  // Nobody waits at a door on a field.
  const home = typeof v.at === 'string' && v.scene.kind !== 'field' && v.scene.kind !== 'muster';
  if (!entered.includes('door') && !entered.includes('riders')) return <div className="door bare" />;
  // Whoever you speak to has come in, and waits no longer.
  const { scene } = v, all = v.door.filter((d) => scene.kind !== 'meeting' || !scene.who.includes(d.who.id)), shown = all.slice(0, 5);
  const riders = DOOR.riders(v.riders.free, v.riders.back.map((at) => theDay(at)));
  return (
    <section className="door" aria-label={REGION.door}>
      {entered.includes('riders') && (
        <div className="bridles" tabIndex={0} role="img" aria-label={riders}>
          {Array.from({ length: v.riders.free + v.riders.back.length }, (_, i) => <i key={i} className={i < v.riders.free ? 'home' : 'out'} />)}
          <span className="tag" aria-hidden="true">{riders}</span>
        </div>
      )}
      <ul>
        {shown.map((d) => {
          const met = v.people.some((p) => p.who.id === d.who.id);
          const who = met ? fullName(v, d.who.id) : DOOR.stranger;
          return (
            <li key={d.who.id}>
              <button type="button" className="waiting" data-door aria-label={DOOR.waits(who, moment(v.now, d.since))} onClick={() => openLeaf({ kind: 'person', id: d.who.id })}>
                <Portrait face={d.who} w={large ? 92 : 76} h={large ? 84 : 66} venue="hall" unknown={!met} />
                <span>{met ? d.who.name : DOOR.stranger}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {all.length > shown.length && <p>{DOOR.more(all.length - shown.length)}</p>}
      {all.length === 0 && home && <p>{DOOR.empty}</p>}
    </section>
  );
}

/** What the strip covers: the first night until first light, ten days, or forty while time runs. */
function reach(v: View): { from: Minute; to: Minute } {
  if (v.now < 1800) return { from: 1320, to: 1830 };
  const from = dayOf(v.now) * DAY + 360;
  return { from: Math.min(from, v.now), to: from + (v.gear === 'run' ? STRIP_DAYS_RUN : STRIP_DAYS) * DAY };
}
export function Strip({ heading }: { heading: boolean }) {
  const v = useView(), doing = usePage((p) => p.doing), leaf = usePage((p) => p.leaf), { entered } = useDesk();
  const { from, to } = reach(v);
  const x = (at: Minute) => Math.max(0, Math.min(100, ((at - from) / (to - from)) * 100));
  const byDay = new Map<number, View['strip']>();
  const night = v.now < 1800;
  for (const p of v.strip) if (p.at >= v.now && p.at <= to) { const k = night ? p.at : dayOf(p.at); byDay.set(k, [...(byDay.get(k) ?? []), p]); }
  // Pegs that would lie on one another become one.
  const groups: { at: Minute; pegs: View['strip'] }[] = [];
  for (const pegs of [...byDay.values()].sort((a, b) => a[0]!.at - b[0]!.at)) {
    const last = groups[groups.length - 1];
    if (last && x(pegs[0]!.at) - x(last.at) < 7) last.pegs = [...last.pegs, ...pegs]; else groups.push({ at: pegs[0]!.at, pegs });
  }
  // Near the end of the strip there is more room before a peg than after it.
  const gap = (i: number) => (groups[i - 1] ? x(groups[i - 1]!.at) : 0), isLate = (i: number) => x(groups[i]!.at) > 82 && x(groups[i]!.at) - gap(i) > 24;
  const at = typeof v.at === 'string' ? nameOf(v, v.at) : `${STRIP.away} ${nameOf(v, v.at.road[1])}`;
  const date = `${cap(theDay(v.now))}, ${season(v.date.season)}, ${yearWord(v.date.year)}`;
  const wait = v.can.find((f) => f.verb === 'wait' && !f.blocked);
  const H = heading ? 'h1' : 'p';
  const days = night ? 0 : Math.round((to - from) / DAY);
  return (
    <section className="strip" aria-label={REGION.strip}>
      <H className="where" tabIndex={heading ? -1 : undefined}><b>{cap(at)}</b> <span>{date}</span></H>
      <div className="days">
        <i className="needle" style={{ left: `${x(v.now)}%` }} aria-hidden="true" />
        {!night && Array.from({ length: days }, (_, i) => <i key={i} className={`tick${dayOf(from) % 30 + i === 0 ? ' month' : ''}`} style={{ left: `${(i / days) * 100}%` }} aria-hidden="true">{days <= STRIP_DAYS ? ((dayOf(from) + i) % 30) + 1 : (dayOf(from) + i) % 5 === 4 ? ((dayOf(from) + i) % 30) + 1 : ''}</i>)}
        {groups.map(({ at: when0, pegs }, i) => {
          const here = x(when0), late = isLate(i), next = groups[i + 1];
          const room = late ? (here - gap(i)) / 2 : ((next ? x(next.at) : 100) - here) / (next && isLate(i + 1) ? 2 : 1) - 0.6;
          const day = night ? moment(v.now, when0) : when(v.now, when0);
          // Things of more than one day under one peg are told by the first of them.
          const said = pegs.length === 1 ? pegs[0]!.label.text : (night || pegs.every((p) => dayOf(p.at) === dayOf(when0)) ? STRIP.things : STRIP.from)(pegs.length, day);
          const label = pegs.length === 1 ? STRIP.one(pegs[0]!.label.text, day) + (pegs[0]!.label.who ? ` ${nameOf(v, pegs[0]!.label.who)}.` : '') : said;
          return (
            <button key={when0} type="button" className={`peg${late ? ' late' : ''}`} style={{ ...(late ? { right: `${100 - here}%` } : { left: `${here}%` }), maxWidth: `${Math.max(9, room)}%` }} aria-label={label} onClick={() => openLeaf({ kind: 'day', at: when0 })}>
              <span>{said}</span>
              <span className="tag" aria-hidden="true">{pegs.length === 1 ? label : pegs.map((p) => p.label.text).join(' ')}</span>
            </button>
          );
        })}
        {doing === 'run' && <span className="day" aria-hidden="true">{dayNumber(v.now)}</span>}
      </div>
      {(entered.includes('run') || wait) && doing !== 'run' && v.scene.kind === 'map' && <button type="button" className="word run" aria-expanded={leaf?.kind === 'wait'} disabled={!wait} onClick={() => openLeaf({ kind: 'wait' })}>{STRIP.run}</button>}
    </section>
  );
}

export function Hem() {
  const v = useView(), { entered, settings } = useDesk(), opened = usePage((p) => p.opened), large = useLarge();
  const [back, setBack] = useState(0);
  if (!entered.includes('hem')) return <div className="hem bare" />;
  const all = [...v.hem].sort((a, b) => a.at - b.at);
  const end = Math.max(0, all.length - back), shown = all.slice(Math.max(0, end - PICTURES), end);
  // A year at a time, and at least one picture.
  const earlier = () => { const first = shown[0]; if (first) setBack(all.length - Math.max(1, all.findIndex((p) => p.at > first.at - YEAR))); };
  const later = () => { const last = shown[shown.length - 1]; const n = last ? all.filter((p) => p.at <= last.at + YEAR).length : all.length; setBack(Math.max(0, all.length - Math.max(n, end + 1))); };
  return (
    <section className="hem" aria-label={REGION.hem}>
      <div className="bynames">{v.myByNames.map((l) => <p key={l.key + l.text}>{l.text}</p>)}</div>
      {end > PICTURES && <button type="button" className="word" onClick={earlier}>{CORNER.earlier}</button>}
      <ol>
        {shown.map((p, i) => (
          <li key={`${p.at}${p.shows}`} style={{ marginTop: (p.at * 7 + i * 5) % 13 }}>
            {opened.filter((o) => o < p.at && (i === 0 || o >= shown[i - 1]!.at)).map((o) => <Seam key={o} at={o} h={large ? 120 : 92} plain={settings.plain} />)}
            <Scrap p={p} px={large ? 104 : 80} />
          </li>
        ))}
      </ol>
      {back > 0 && <button type="button" className="word" onClick={later}>{CORNER.later}</button>}
    </section>
  );
}
/** Where an older copy of the reign was opened, the cloth was unpicked. */
function Seam({ at, h, plain }: { at: Minute; h: number; plain: boolean }) {
  const v = useView(), canvas = useRef<HTMLCanvasElement>(null), say = CORNER.seam(when(v.now, at));
  useEffect(() => { if (canvas.current) try { sewn.drawSeam(canvas.current, h, { ground: v.look.ground, key: String(at) }); } catch (e) { noteError(e, true); } }, [at, h, v.look.ground, plain]);
  return <span className="seam" tabIndex={0} role="img" aria-label={say}>{plain ? null : <canvas ref={canvas} aria-hidden="true" />}<span className="tag" aria-hidden="true">{say}</span></span>;
}
/** `plain`: opened, with its words sewn beneath it. Then whoever listens hears them, and nobody reads them twice. */
export function Scrap({ p, px, plain = false }: { p: Picture; px: number; plain?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [broken, setBroken] = useState(false);
  const words = useDesk().settings.plain, ground = usePage((s) => s.view?.look.ground), size = sewn.pictureSize(px);
  const real = !broken && !words;
  useEffect(() => {
    if (real && canvas.current) try { sewn.drawPicture(canvas.current, p, px, plain && ground ? { ground } : {}); } catch (e) { noteError(e, true); setBroken(true); }
  }, [p, px, real, plain, ground]);
  const picture = real ? <canvas ref={canvas} style={{ width: size.w, height: size.h }} {...(plain ? { role: 'img', 'aria-label': p.caption.text } : { 'aria-hidden': true })} /> : <span className={`grey-scrap${p.loose ? ' loose' : ''}`} style={{ width: px, height: Math.round(px * 0.82) }} aria-hidden="true">{p.cast.slice(0, 4).map((c, i) => <i key={c} style={{ height: `${30 + (p.sizes[i] ?? 10) * 3}%` }} />)}</span>;
  if (plain) return picture;
  return (
    <button type="button" className="scrap" aria-label={`${p.caption.text} ${cap(theDay(p.at))}`} onClick={() => openLeaf({ kind: 'corner', at: p.at, shows: p.shows })}>
      {picture}<span className="tag" aria-hidden="true">{p.caption.text}</span>
    </button>
  );
}

export function Foot({ only, title }: { only: boolean; title: boolean }) {
  const desk = useDesk(), leaf = usePage((p) => p.leaf?.kind);
  // Before a reign is open there is nothing to look up.
  const entered = title ? [] : desk.entered;
  const items = [
    ['places', FOOT.places, !title && entered.includes('map')], ['people', FOOT.people, entered.includes('people')], ['said', FOOT.said, entered.includes('said')], ['begun', FOOT.begun, entered.includes('begun')],
    ['notebook', FOOT.notebook, entered.includes('notebook')], ['settings', FOOT.settings, true], ['keys', FOOT.keys, true], ['report', FOOT.report, true],
  ] as const;
  return (
    <nav className="foot" aria-label={REGION.foot}>
      {items.filter(([k, , on]) => on && (!only || k === 'report')).map(([k, name]) => (
        <button key={k} type="button" className="word" aria-expanded={leaf === k} onClick={() => openLeaf({ kind: k })}>{name}</button>
      ))}
      <span className="build">{HAND.build}</span>
    </nav>
  );
}
