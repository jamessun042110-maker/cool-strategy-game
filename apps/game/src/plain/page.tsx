/**
 * The plain page: one canned View as a list, without pictures, colours or type. `?canned=<name>` opens another one.
 * Keel wrote it, so that Screens, Cloth and Faces have something to look at. It goes to Screens when the skeleton lands.
 */
import { useEffect, useState } from 'react';
import type { Claim, Form, Line, Minute, Ref, View } from '@holds/contracts';

/** Every file in packages/contracts/canned, by its name. Vite finds them, so there is no list to keep. */
const files = import.meta.glob<{ view: View }>('../../../../packages/contracts/canned/*.ts');
const canned = Object.fromEntries(Object.entries(files).map(([path, load]) => [path.replace(/^.*\/|\.ts$/g, ''), load]));

export function Plain() {
  const name = new URLSearchParams(location.search).get('canned') ?? 'night-map';
  const [view, setView] = useState<View | null>(null);
  useEffect(() => { void canned[name]?.().then((m) => setView(m.view)); }, [name]);

  return (
    <main>
      <nav>{Object.keys(canned).map((n) => <a key={n} href={`?canned=${n}`}>{n} </a>)}</nav>
      {!canned[name] && <p>There is no canned view called {name}.</p>}
      {view && <Everything v={view} />}
    </main>
  );
}

function Everything({ v }: { v: View }) {
  const name = (ref: Ref) => v.names[ref] ?? `(${ref} has no name)`;
  const claim = <T,>(c: Claim<T> | null, say: (value: T) => string) => (c ? `${say(c.value)}, ${c.saidBy ? `says ${name(c.saidBy)}` : 'seen by you'}` : 'nobody has counted');
  return (
    <>
      <h1>{typeof v.at === 'string' ? name(v.at) : 'on the road'}, {time(v.now)}</h1>
      <p>Day {v.date.day} of month {v.date.month}, {v.date.season}, year {v.date.year}. You are {v.me.name}. Gear: {v.gear}. Riders at home: {v.riders.free}.</p>

      <List title="What waits" of={v.matters} show={(m) => <><Said l={m.line} name={name} />{m.at && ` At ${name(m.at)}.`} {claim(m.due, (at) => `Until ${time(at)}`)}. {m.nearest ? `Nearest: ${name(m.nearest)}.` : ''}</>} />
      <List title="What can be done" of={v.can} show={(f) => <Doing f={f} name={name} />} />
      <List title="Meanwhile" of={v.meanwhile} show={(l) => <Said l={l} name={name} />} />
      <List title="Ahead" of={v.strip} show={(p) => <>{time(p.at)}: <Said l={p.label} name={name} /></>} />
      <List title="At the table" of={v.table} show={(f) => (f ? `${f.name}, ${f.age}` : 'an empty stool')} />
      <List title="People" of={v.people} show={(p) => `${p.who.name}, ${p.who.age}, ${p.post ?? 'no post'}. ${claim(p.at, name)}. Posture: ${p.who.bearing.pose}. Wears: ${p.who.wears.map((w) => w.what).join(', ') || 'nothing special'}.`} />
      <List title="Places" of={v.places} show={(p) => `${p.name}. ${claim(p.whose, (w) => (w ? name(w) : 'nobody rules it'))}. ${claim(p.garrisoned, (g) => (g ? 'soldiers stand there' : 'no soldiers'))}.`} />
      <List title="Roads" of={v.roads} show={(r) => `${name(r.a)} to ${name(r.b)}, ${r.kind}. Days in summer: ${r.days.summer}. ${r.days.winter === null ? 'Shut in winter' : `In winter: ${r.days.winter}`}.`} />
      <List title="Bands" of={v.bands} show={(b) => `${name(b.whose)}: ${claim(b.men, String)}, ${claim(b.at, name)}`} />
      <List title="The hem" of={v.hem} show={(p) => p.caption.text} />
      <details><summary>The whole View</summary><pre>{JSON.stringify(v, null, 2)}</pre></details>
    </>
  );
}

function List<T>({ title, of, show }: { title: string; of: readonly T[]; show: (item: T) => React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {of.length === 0 ? <p>Nothing yet.</p> : <ul>{of.map((item, i) => <li key={i}>{show(item)}</li>)}</ul>}
    </section>
  );
}
function Said({ l, name }: { l: Line; name: (ref: Ref) => string }) {
  const known = l.because ? l.because.text : l.couldSay?.map(name).join(', ');
  return <>{l.who ? `${name(l.who)}: ` : ''}"{l.text}"{known && <> <i>Why? {known}</i></>}</>;
}
function Doing({ f, name }: { f: Form; name: (ref: Ref) => string }) {
  const price = f.full === null || f.full === f.costs ? `${f.costs} minutes` : `${f.costs} minutes, explained properly ${f.full}`;
  return (
    <>
      <b>{f.verb}</b> at {name(f.at)}{f.to.length > 0 && `, ${f.to.map(name).join(' or ')}`}. {price}.
      {f.about.length > 0 && ` About: ${f.about.map(name).join(', ')}.`}
      {f.aims.length > 0 && ` Aims: ${f.aims.join(', ')}.`}
      {f.parts.length > 0 && ` Can be left open: ${f.parts.join(', ')}.`}
      {f.blocked && <> Not now. <Said l={f.blocked} name={name} /></>}
    </>
  );
}
const two = (n: number) => String(n).padStart(2, '0');
const time = (at: Minute) => `day ${Math.floor(at / 1440) + 1}, ${two(Math.floor((at % 1440) / 60))}:${two(at % 60)}`;
