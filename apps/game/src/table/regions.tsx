/** The regions round the map. They never move. One that has held nothing yet is bare oak without a frame. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Line, Minute, PersonId, Picture, Stock, View } from '@holds/contracts';
import { sewn } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { openLeaf, useDesk, usePage, useView } from '../game/store.ts';
import { DAY, MEANWHILE, PICTURES, STRIP_DAYS, STRIP_DAYS_RUN, YEAR } from '../numbers.ts';
import { dayOf, firstNight, isNight, partOfDay } from '../game/time.ts';
import { fullName, matterAt, nameOf, pose, source } from '../say.ts';
import { CORNER, DOOR, FOOT, HAND, MEAN, REGION, STOCK, STRIP, TABLE, YEAR as yearWord, cap, dayNumber, goesHere, lamp, moment, season, theDay, when } from '../words.ts';
import { Candle, Doorway, dressOf } from './Drawn.tsx';
import { Portrait, lookOf } from './Face.tsx';
import { Hands } from './Hands.tsx';
import { Replies, Said } from './bits.tsx';
import { grown } from '../style/grow.ts';
import { plain } from '../plainly.ts';
import { besidePegs } from './layout.ts';

/** Seats and the visitor have two sizes, one for each size of window. */
export function useLarge(): boolean {
  const ask = '(min-width: 1440px) and (min-height: 900px)';
  const [large, setLarge] = useState(() => matchMedia(ask).matches);
  useEffect(() => { const m = matchMedia(ask), on = () => setLarge(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return large;
}

/** Whoever stands in the hall, on either side of you. */
const standing = (v: View): (PersonId | null)[] => (v.scene.kind === 'meeting' && v.scene.venue === 'hall' ? [...v.scene.who, ...(v.scene.behind ?? []).map((b) => b.who)] : []);
/** How far shoulders and elbows reach over into the next seat, on each side. */
export const ELBOW = 28;
/** How far hands and sleeves reach down over the wood. */
export const REACH = 20;
export function Table() {
  const v = useView(), large = useLarge(), { entered } = useDesk();
  /** Pointing at somebody also shows whom they look at: that name turns bright. */
  const [pointed, setPointed] = useState<PersonId | null>(null), seen = v.table.find((f) => f?.id === pointed)?.bearing.at ?? null;
  const speaker = v.scene.kind === 'meeting' ? v.scene.who[0] ?? null : null;
  const talking = usePage((p) => p.leaf !== null) || v.scene.kind === 'meeting' || v.woken !== null;
  const [w, h] = large ? [178, 212] : [156, 164];
  return (
    <section className="table" aria-label={REGION.table}>
      <ol>
        {v.table.map((f, i) => {
          if (!f && !entered.includes(`seat-${i}`)) return null;
          // Whoever stands in the hall is not at the table as well.
          if (f && standing(v).includes(f.id)) return <li key={i} style={{ width: w }} />;
          return (
            <li key={i} style={{ width: w }}>
              {f ? (
                <button type="button" className={`seat${seen === f.id ? ' seen' : ''}${speaker === f.id ? ' speaks' : ''}`} onPointerEnter={() => setPointed(f.id)} onPointerLeave={() => setPointed(null)} onFocus={() => setPointed(f.id)} onBlur={() => setPointed(null)} data-seat={i + 1} aria-label={`${fullName(v, f.id)}, ${pose(v, f.id)}`} onClick={() => openLeaf({ kind: 'person', id: f.id })}>
                  <Portrait face={f} w={w + 2 * ELBOW} h={h} venue={v.scene.kind === 'meeting' ? v.scene.venue : 'hall'} look={lookOf(v, f, i, speaker)} quiet={talking} {...(v.scene.kind === 'muster' || v.scene.kind === 'field' ? { loose: true } : { over: 14 })} />
                  <b>{f.name}</b><span className="tag" aria-hidden="true">{cap(pose(v, f.id))}.</span>
                </button>
              ) : <div className="seat empty"><Portrait face={null} w={w + 2 * ELBOW} h={h} venue="hall" /><span className="unseen">{TABLE.empty}</span></div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** How much of the candle is left. At night it is another one, for the two halves of the night. */
const LEFT = { morning: 1, midday: 0.75, afternoon: 0.5, evening: 0.25, night: 1, late: 0.5 } as const;
const LEVEL = { morning: 4, midday: 3, afternoon: 2, evening: 1, night: 2, late: 1 } as const;
export function Lamp({ after }: { after?: number }) {
  const v = useView();
  const here = partOfDay(v.now), quiet = v.gear === 'run';
  // What a meeting takes is gone already when it begins, and the candle says so.
  const part = goesHere(v) ? partOfDay(v.now + (v.can.find((f) => f.verb === 'wait' && !f.blocked)?.costs ?? 0)) : here;
  const spent = quiet ? v.can.find((f) => f.verb === 'see' && f.blocked)?.blocked : undefined;
  const free = !spent || v.can.some((f) => f.verb === 'see' && !f.blocked);
  const night = isNight(v.now);
  return (
    <section className="lamp" aria-label={REGION.lamp} data-level={quiet ? 'quiet' : night ? `night-${LEVEL[part]}` : LEVEL[part]} data-after={after}>
      <Candle left={LEFT[part]} now={v.now} />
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
  const lines = [...v.meanwhile].reverse().filter((l) => !fresh || (!stood.has(lineKey(l)) && dayOf(l.at ?? v.now) === dayOf(v.now))).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  // Three lines if they are short, two if they are not, so that the cloth above them stays in sight.
  const shown = lines.slice(0, lines.slice(0, MEANWHILE).reduce((n, l) => n + l.text.length + 12, 0) > MEANWHILE * 72 ? MEANWHILE - 1 : MEANWHILE);
  useEffect(() => { if (!fresh) for (const l of v.meanwhile) stood.add(lineKey(l)); }, [v, fresh]);
  if (lines.length === 0) return null;
  return (
    <section className="meanwhile" aria-label={REGION.meanwhile}>
      <div className="lines">{shown.map((l, i) => <div key={`${l.at}${l.text}${i}`}><Said v={v} line={l} day={dayOf(l.at ?? v.now) !== dayOf(v.now)} />{!fresh && <><Hands v={v} line={l} /><Replies v={v} line={l} /></>}</div>)}</div>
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
      {(home || all.length > 0) && <Doorway who={all[0]?.who ?? null} met={!!all[0] && v.people.some((p) => p.who.id === all[0]!.who.id)} />}
      <ul>
        {shown.map((d) => {
          const met = v.people.some((p) => p.who.id === d.who.id);
          const who = met ? fullName(v, d.who.id) : DOOR.stranger;
          return (
            <li key={d.who.id}>
              <button type="button" className="waiting" data-door aria-label={DOOR.waits(who, moment(v.now, d.since))} onClick={() => openLeaf({ kind: 'person', id: d.who.id })}>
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

/** How wide words are in the type of the strip. */
let pen: CanvasRenderingContext2D | null = null;
function textWidth(text: string): number {
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * 7.6;
  pen.font = '500 16px "Alegreya Sans"';
  return pen.measureText(text).width;
}
/** What the strip covers: the first night until first light, ten days, or forty while time runs. */
function reach(v: View): { from: Minute; to: Minute } {
  const first = firstNight(v);
  if (first) return { from: first.from, to: first.to + 30 };
  const from = dayOf(v.now) * DAY + 360;
  return { from: Math.min(from, v.now), to: from + (v.gear === 'run' ? STRIP_DAYS_RUN : STRIP_DAYS) * DAY };
}
export function Strip({ heading }: { heading: boolean }) {
  const v = useView(), doing = usePage((p) => p.doing), leaf = usePage((p) => p.leaf), { entered, settings } = useDesk();
  const { from, to } = reach(v), days0 = useRef<HTMLDivElement>(null), [wide, setWide] = useState(900);
  useLayoutEffect(() => {
    const el = days0.current!, o = new ResizeObserver(() => setWide(el.clientWidth));
    setWide(el.clientWidth);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const x = (at: Minute) => Math.max(0, Math.min(100, ((at - from) / (to - from)) * 100));
  const byDay = new Map<number, View['strip']>();
  const night = firstNight(v) !== null;
  for (const p of v.strip) if (p.at >= v.now && p.at <= to) { const k = night ? p.at : dayOf(p.at); byDay.set(k, [...(byDay.get(k) ?? []), p]); }
  // Pegs that would lie on one another become one.
  const groups: { at: Minute; pegs: View['strip'] }[] = [];
  for (const pegs of [...byDay.values()].sort((a, b) => a[0]!.at - b[0]!.at)) {
    const last = groups[groups.length - 1];
    if (last && x(pegs[0]!.at) - x(last.at) < 7) last.pegs = [...last.pegs, ...pegs]; else groups.push({ at: pegs[0]!.at, pegs });
  }
  // Whole words, on the side where there is room, or fewer of them. Nothing anybody says is cut.
  const said = besidePegs(groups.map(({ at: when0, pegs }) => {
    const one = pegs.length === 1 ? pegs[0]!.label : null, day = night ? moment(v.now, when0) : when(v.now, when0);
    const says = one ? [one.text, STRIP.some(1)] : [(night || pegs.every((p) => dayOf(p.at) === dayOf(when0)) ? STRIP.things : STRIP.from)(pegs.length, day), STRIP.some(pegs.length)];
    return { x: (x(when0) / 100) * wide, says: says.map((text) => ({ text, w: textWidth(text) * (1 + settings.text * 0.125) + 16 })) };
  }), wide);
  const at = typeof v.at === 'string' ? nameOf(v, v.at) : `${STRIP.away} ${nameOf(v, v.at.road[1])}`;
  const date = `${cap(theDay(v.now))}, ${season(v.date.season)}, ${yearWord(v.date.year)}`;
  const wait = v.can.find((f) => f.verb === 'wait' && !f.blocked);
  const H = heading ? 'h1' : 'p';
  const days = night ? 0 : Math.round((to - from) / DAY);
  return (
    <section className="strip" aria-label={REGION.strip}>
      <H className="where" tabIndex={heading ? -1 : undefined}><b>{cap(at)}</b> <span>{date}</span></H>
      <div className="days" ref={days0}>
        <i className="needle" style={{ left: `${x(v.now)}%` }} aria-hidden="true" />
        {!night && Array.from({ length: days }, (_, i) => <i key={i} className={`tick${dayOf(from) % 30 + i === 0 ? ' month' : ''}`} style={{ left: `${(i / days) * 100}%` }} aria-hidden="true">{days <= STRIP_DAYS ? ((dayOf(from) + i) % 30) + 1 : (dayOf(from) + i) % 5 === 4 ? ((dayOf(from) + i) % 30) + 1 : ''}</i>)}
        {groups.map(({ at: when0, pegs }, i) => {
          const here = x(when0), beside = said[i]!, one = pegs.length === 1 ? pegs[0]!.label : null, day = night ? moment(v.now, when0) : when(v.now, when0);
          const label = one ? STRIP.one(one.text, day) + (one.who ? ` ${nameOf(v, one.who)}.` : '') : (night || pegs.every((p) => dayOf(p.at) === dayOf(when0)) ? STRIP.things : STRIP.from)(pegs.length, day);
          return (
            <button key={when0} type="button" className={`peg${beside.left ? ' late' : ''}`} style={beside.left ? { right: `${100 - here}%` } : { left: `${here}%` }} aria-label={label} onClick={() => { const m = one && matterAt(v, pegs[0]!); openLeaf(m ? { kind: 'matter', id: m.about } : { kind: 'day', at: when0 }); }}>
              <span>{beside.text}</span>
              <span className="tag" aria-hidden="true">{one ? label : pegs.map((p) => p.label.text).join(' ')}</span>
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
  const [back, setBack] = useState(0), band = useRef<HTMLElement>(null), cloth = useRef<HTMLCanvasElement>(null);
  const bare = !entered.includes('hem');
  // A strip of the same cloth, along the front of the table.
  useEffect(() => {
    const el = band.current, c = cloth.current;
    if (!el || !c) return undefined;
    const px = large ? 124 : 96;
    const lay = () => {
      // The place of the next picture is basted already, after the last one that is there.
      const last = el.querySelector('ol li:last-child')?.getBoundingClientRect().right, x = last === undefined ? null : (last - el.getBoundingClientRect().left) / grown() + 40 + px / 2;
      try { sewn.drawHem(c, { w: el.clientWidth, h: el.clientHeight }, v.look.ground, { key: v.look.ground, ...(x !== null && back === 0 && x + px / 2 < el.clientWidth ? { next: { x, px } } : {}) }); } catch (e) { noteError(e, true); }
    };
    lay();
    const o = new ResizeObserver(lay), list = el.querySelector('ol');
    o.observe(el);
    if (list) o.observe(list);
    return () => o.disconnect();
  }, [bare, v.look.ground, v.hem.length, back, large, settings.plain]);
  if (!entered.includes('hem')) return <div className="hem bare" />;
  const all = [...v.hem].sort((a, b) => a.at - b.at);
  const end = Math.max(0, all.length - back), shown = all.slice(Math.max(0, end - PICTURES), end);
  // A year at a time, and at least one picture.
  const earlier = () => { const first = shown[0]; if (first) setBack(all.length - Math.max(1, all.findIndex((p) => p.at > first.at - YEAR))); };
  const later = () => { const last = shown[shown.length - 1]; const n = last ? all.filter((p) => p.at <= last.at + YEAR).length : all.length; setBack(Math.max(0, all.length - Math.max(n, end + 1))); };
  return (
    <section className="hem" aria-label={REGION.hem} ref={band}>
      {!settings.plain && <canvas ref={cloth} className="ground" aria-hidden="true" />}
      <div className="bynames">{v.myByNames.map((l) => <p key={l.key + l.text}>{l.text}</p>)}</div>
      {end > PICTURES && <button type="button" className="word" onClick={earlier}>{CORNER.earlier}</button>}
      <ol>
        {shown.map((p, i) => (
          <li key={`${p.at}${p.shows}`} style={{ marginTop: (p.at * 7 + i * 5) % 13 }}>
            {opened.filter((o) => o < p.at && (i === 0 || o >= shown[i - 1]!.at)).map((o) => <Seam key={o} at={o} h={large ? 148 : 112} plain={settings.plain} />)}
            <Scrap p={p} px={large ? 124 : 96} />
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
/** A picture held up to the eyes, while somebody points at it. */
const HELD = 250;
export function Scrap({ p, px, plain = false }: { p: Picture; px: number; plain?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [broken, setBroken] = useState(false), [near, setNear] = useState(false);
  const words = useDesk().settings.plain, view = usePage((s) => s.view), ground = view?.look.ground, size = sewn.pictureSize(px);
  const real = !broken && !words;
  useEffect(() => {
    if (real && canvas.current) try { sewn.drawPicture(canvas.current, p, px, { ...(plain && ground ? { ground } : {}), ...(view ? { dress: dressOf(view) } : {}) }); } catch (e) { noteError(e, true); setBroken(true); }
  }, [p.at, p.shows, p.loose, p.finished, px, real, plain, ground]);  // eslint-disable-line
  const picture = real ? <canvas ref={canvas} style={{ width: size.w, height: size.h }} {...(plain ? { role: 'img', 'aria-label': p.caption.text || CORNER.wordsGone } : { 'aria-hidden': true })} /> : <span className={`grey-scrap${p.loose ? ' loose' : ''}`} style={{ width: px, height: Math.round(px * 0.82) }} aria-hidden="true">{p.cast.slice(0, 4).map((c, i) => <i key={c} style={{ height: `${30 + (p.sizes[i] ?? 10) * 3}%` }} />)}</span>;
  if (plain) return picture;
  return (
    <button type="button" className="scrap" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)} aria-label={`${p.caption.text || CORNER.wordsGone} ${cap(theDay(p.at))}`} onClick={() => openLeaf({ kind: 'corner', at: p.at, shows: p.shows })}>
      {picture}<span className={`tag${real ? ' held' : ''}`} aria-hidden="true">{near && real && <Scrap p={p} px={HELD} plain />}{p.caption.text || CORNER.wordsGone}</span>
    </button>
  );
}

export function Foot({ only, title }: { only: boolean; title: boolean }) {
  const desk = useDesk(), leaf = usePage((p) => p.leaf?.kind);
  // Before a reign is open there is nothing to look up.
  const entered = title ? [] : desk.entered, v0 = usePage((p) => p.view);
  const items = [
    ['town', FOOT.town, !title && !!plain(v0).brief], ['book', FOOT.book, !title && !!v0?.book], ['places', FOOT.places, !title && entered.includes('map')], ['people', FOOT.people, entered.includes('people')], ['said', FOOT.said, entered.includes('said') && !v0?.book], ['begun', FOOT.begun, entered.includes('begun')],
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
