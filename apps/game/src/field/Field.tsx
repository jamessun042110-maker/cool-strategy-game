/** War, as far as somebody who stands in it can see. The ground takes the place of the map. */
import type { FieldScene, KnownPerson, Part, PersonId, PlaceId, Scene, Sentence, View } from '@holds/contracts';
import { openLeaf, useView } from '../game/store.ts';
import { fullName, nameOf, onDay, source, here, pose } from '../say.ts';
import { FIELD, MATTER, MUSTER, PARTS_OF_FIELD, PIECE, STANCE, TENT, and, cap } from '../words.ts';
import type { ReactNode } from 'react';
import { Doables, Said } from '../table/bits.tsx';
import { Portrait } from '../table/Face.tsx';
import { LeafSheet } from '../table/Leaf.tsx';
import { MapRegion } from '../table/Map.tsx';
import { plain } from '../plainly.ts';
import { BattlePage } from './Battle.tsx';
import { toldTo } from '../read.ts';
import { Door, Hem, Lamp, Meanwhile, Strip, Table, Tallies, useLarge } from '../table/regions.tsx';

/** The field with the seats, the strip and the hem round it, as it was in the town. */
function Whole({ heading, middle, children }: { heading: boolean; middle: ReactNode; children?: ReactNode }) {
  return <><Table /><Lamp /><Tallies />{middle}{children}<Door /><Strip heading={heading} /><Hem /></>;
}

type Seen = FieldScene['see'][number];
const PARTS: readonly Part[] = ['left', 'middle', 'right', 'reserve'];
const field = (v: View): FieldScene => v.scene as FieldScene;
const named = (part: Part, side: 'ours' | 'theirs') => (side === 'ours' ? FIELD.ourPart : FIELD.theirPart)(PARTS_OF_FIELD[part]);
const seenOf = (v: View, part: Part, side: 'ours' | 'theirs'): Seen | undefined => field(v).see.filter((s) => s.part === part && s.side === side).sort((a, b) => b.asOf - a.asOf)[0];

/** What can be said about a part from where you stand. What you cannot see is told as it last was. */
function stateOf(v: View, s: Seen | undefined, part: Part): string {
  if (!s) return FIELD.never;
  const stance = STANCE[s.stance];
  if (s.how === 'saw' && s.asOf === v.now) return `${cap(stance)}.`;
  return `${FIELD.unseen(PARTS_OF_FIELD[part])} ${v.now - s.asOf <= 40 ? FIELD.before(stance) : FIELD.earlier(stance)}`;
}
/** A sentence as it was given, with what was left open. */
export function sentenceOf(v: View, to: PersonId | null, s: Sentence): string {
  const left = s.left.filter((g) => g !== 'about').map((g) => PIECE[g].open);
  return `${toldTo(v, to, s)}${left.length ? ` ${FIELD.leftOpen(and(left))}` : ''}`;
}

/** Men as short dashes in rows. How they stand is the whole picture. */
function Men({ stance, theirs }: { stance: Seen['stance'] | null; theirs: boolean }) {
  const n = 40;
  return (
    <span className={`men ${stance ?? 'unknown'}${theirs ? ' theirs' : ''}`} aria-hidden="true">
      {stance !== 'gone' && Array.from({ length: n }, (_, i) => {
        const col = i % 10, row = Math.floor(i / 10), stray = (i * 37) % 11, back = theirs ? -1 : 1;
        let x = col * 10, y = row * 22;
        if (stance === 'leaning') x += (3 - row) * 4 * back; else if (stance === 'bunching') { x = 45 + (col - 4.5) * 5.4; y = 33 + (row - 1.5) * 13; }
        else if (stance === 'leaking' && row === (theirs ? 0 : 3)) { x += stray * 2 - 10; y += back * (8 + stray * 2.4); } else if (stance === 'running') { x = (i * 53) % 100; y = 6 + ((i * 29) % 74) + back * stray; }
        return <i key={i} style={{ left: `${x}%`, top: `${y}%` }} />;
      })}
    </span>
  );
}
function Ground({ children }: { children?: ReactNode }) {
  const v = useView(), f = field(v);
  const has = (side: 'ours' | 'theirs') => PARTS.filter((p) => f.see.some((s) => s.part === p && s.side === side) || (side === 'ours' && f.told.some((t) => t.part === p)));
  const block = (part: Part, side: 'ours' | 'theirs') => {
    const s = seenOf(v, part, side), told = side === 'ours' ? f.told.find((t) => t.part === part) : undefined, mine = side === 'ours' && f.mine === part;
    const words = f.phase === 'eve' && !s ? '' : stateOf(v, s, part);
    const captain = told ? (told.captain ? FIELD.captain(nameOf(v, told.captain)) : FIELD.noCaptain) : '';
    return (
      <li key={part} className={part}>
        <button type="button" className={`part${mine ? ' mine' : ''}`} aria-label={[`${named(part, side)}.`, words, captain && `${captain}.`, mine ? FIELD.here : ''].filter(Boolean).join(' ')} onClick={() => openLeaf({ kind: 'part', part, side })}>
          <Men stance={s?.stance ?? (f.phase === 'eve' ? 'straight' : null)} theirs={side === 'theirs'} />
          <b>{named(part, side)}</b>{captain && <em>{captain}</em>}<span>{words}</span>{mine && <strong>{FIELD.here}</strong>}
        </button>
      </li>
    );
  };
  return (
    <section className={`map field ground-${v.look.ground}`} aria-label={FIELD.heading}>
      <ol className="theirs">{has('theirs').map((p) => block(p, 'theirs'))}</ol>
      <ol className="ours">{has('ours').map((p) => block(p, 'ours'))}</ol>
      {f.phase === 'day' && f.mine === null && <p className="riding">{FIELD.riding}</p>}
      {children}
    </section>
  );
}
export function PartLeaf({ part, side }: { part: Part; side: 'ours' | 'theirs' }) {
  const v = useView();
  if (v.scene.kind !== 'field') return <LeafSheet heading={named(part, side)} />;
  const told = field(v).told.find((t) => t.part === part), s = seenOf(v, part, side), ref = `x:${part}` as const;
  const forms = v.can.filter((f) => (side === 'ours' && told?.captain && f.to.includes(told.captain)) || f.about.includes(ref));
  return (
    <LeafSheet heading={named(part, side)}>
      <p>{stateOf(v, s, part)}</p>
      {side === 'ours' && <><h3>{FIELD.told}</h3>
        {told?.captain && <p>{FIELD.captain(nameOf(v, told.captain))}.</p>}
        <p>{told?.say ? sentenceOf(v, told.captain ?? null, told.say) : FIELD.nothingTold}</p></>}
      <Doables v={v} forms={forms} known={{ about: ref, ...(side === 'ours' && told?.captain ? { to: [told.captain] } : {}) }} />
    </LeafSheet>
  );
}

function Panel({ sub, children }: { sub: string; children: ReactNode }) {
  const v = useView();
  return <section className="talk" aria-labelledby="who"><header><h1 id="who" tabIndex={-1}>{cap(nameOf(v, here(v) as PlaceId))}</h1><p className="sub">{sub}</p></header>{children}</section>;
}
/** One rider with news, how many are left, and one act. Then everybody moves. */
export function FieldBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), f = field(v), { fight } = plain(v);
  if (fight) return <BattlePage fight={fight} leaf={leaf} />;
  return (
    <Whole heading={false} middle={<Ground />}>
      {leaf ?? (
        <Panel sub={FIELD.heading}>
          <div className="lines">{f.heard ? <Said v={v} line={f.heard} keep={false} /> : <p>{FIELD.nobodySays}</p>}</div>
          <p className="note">{FIELD.riders(f.ridersLeft)}</p>
          <div className="can"><Doables v={v} forms={v.can} to={[]} /></div>
        </Panel>
      )}
    </Whole>
  );
}
export function EveBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), f = field(v);
  return (
    <Whole heading={false} middle={<Ground />}>
      {leaf ?? (
        <Panel sub={FIELD.eve}>
          <div className="lines">
            {f.heard && <Said v={v} line={f.heard} />}
            <h2>{FIELD.plan}</h2>
            <ul className="plain">{f.told.map((t) => <li key={t.part}><b>{named(t.part, 'ours')}</b>{t.captain ? `, ${nameOf(v, t.captain)}` : ''}. {t.say ? sentenceOf(v, t.captain ?? null, t.say) : FIELD.nothingTold}</li>)}</ul>
          </div>
          <div className="can"><Doables v={v} forms={v.can} /></div>
        </Panel>
      )}
    </Whole>
  );
}
/** Three moments and six places to be. Whoever is nearest does it where you do not go. */
export function AfterBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), f = field(v);
  return (
    <Whole heading={false} middle={<Ground />}>
      {leaf ?? (
        <Panel sub={FIELD.after}>
          <div className="lines">{f.heard && <Said v={v} line={f.heard} />}
            {v.matters.length > 0 && <><h2>{FIELD.waits}</h2><ul className="plain">{v.matters.map((m) => <li key={m.about}><Said v={v} line={m.line} />{m.nearest && <small>{MATTER.nearest(nameOf(v, m.nearest))}</small>}</li>)}</ul></>}
          </div>
          <div className="can"><Doables v={v} forms={v.can} /></div>
        </Panel>
      )}
    </Whole>
  );
}

/** Everybody who came, one dash for ten. */
function Host({ men, w }: { men: number; w: number }) {
  const n = Math.min(120, Math.max(1, Math.round(men / 10))), wide = Math.max(1, Math.floor((w - 24) / 12));
  return <span className="host" aria-hidden="true" style={{ width: wide * 12, height: Math.ceil(n / wide) * 13 }}>{Array.from({ length: n }, (_, i) => <i key={i} style={{ left: (i % wide) * 12 + ((i * 7) % 3), top: Math.floor(i / wide) * 13 + ((i * 5) % 3) }} />)}</span>;
}
/** Standards in a row, and a gap with a name for each who has not come. */
export function MusterBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), m = v.scene as Extract<Scene, { kind: 'muster' }>, large = useLarge();
  const person = (id: PersonId): KnownPerson | undefined => v.people.find((p) => p.who.id === id);
  const all = m.came.length + m.missing.length, w = Math.min(large ? 160 : 140, Math.floor((large ? 800 : 700) / Math.max(1, all)) - 8);
  return (
    <Whole heading={false} middle={(
      <section className={`map muster ground-${v.look.ground}`} aria-label={MUSTER.came}>
        <ol>
          {m.came.map((c) => (
            <li key={c.standard} style={{ width: w }}>
              <button type="button" className="standard" aria-label={`${nameOf(v, c.standard)}, ${MUSTER.men(c.men.value)}. ${source(v, c.men)}`} onClick={() => openLeaf({ kind: 'person', id: c.standard })}>
                <Portrait face={person(c.standard)?.who ?? null} w={w} h={Math.round(w * 1.1)} venue="road" loose />
                <b>{nameOf(v, c.standard)}</b><span>{MUSTER.men(c.men.value)}</span><small>{source(v, c.men)}</small>
              </button>
              <Host men={c.men.value} w={w} />
            </li>
          ))}
          {m.missing.map((p) => (
            <li key={p} className="gap" style={{ width: w }}>
              <button type="button" className="standard" aria-label={MUSTER.gap(nameOf(v, p))} onClick={() => openLeaf({ kind: 'person', id: p })}><Portrait face={null} w={w} h={Math.round(w * 1.1)} venue="road" loose /><b>{nameOf(v, p)}</b><small>{MUSTER.gap(nameOf(v, p))}</small></button>
            </li>
          ))}
        </ol>
      </section>
    )}>
      {leaf ?? (
        <Panel sub={MUSTER.heading}>
          <div className="lines">{v.meanwhile.slice(0, 3).map((l, i) => <Said key={i + l.text} v={v} line={l} />)}{m.missing.length === 0 && <p>{MUSTER.nobodyMissing}</p>}</div>
          <div className="can"><Doables v={v} forms={v.can} /></div>
        </Panel>
      )}
    </Whole>
  );
}

/** In somebody else's camp, with your cloth as it was on that day. */
export function TentBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), by = v.powers.find((p) => p.id === v.captive!.by);
  return (
    <>
      <div className="room tent">
        <MapRegion quiet><Meanwhile /></MapRegion>
        {leaf ?? (
          <section className="talk" aria-labelledby="who">
            <header><h1 id="who" tabIndex={-1}>{TENT.heading(by?.head ? fullName(v, by.head) : by?.name ?? '')}</h1><p className="sub">{TENT.since(onDay(v, v.captive!.since))}</p></header>
            <div className="lines">{v.door.map((d) => <p key={d.who.id}>{d.who.name}, {pose(v, d.who.id)}.</p>)}</div>
            <div className="can"><Doables v={v} forms={v.can} /></div>
          </section>
        )}
      </div>
      <Lamp /><Strip heading={false} />
    </>
  );
}
