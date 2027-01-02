/**
 * The plain page: a View as a list, without pictures, colours or type. `?plain` plays a reign on the rules, `&seed=7` chooses which.
 * `&canned=<name>` shows one canned View instead, in which nothing can be done.
 */
import { useEffect, useRef, useState } from 'react';
import type { Act, Claim, Form, Line, Ref, Save, View } from '@holds/contracts';
import { BUILD, rules, type Player, type Turn } from '../game/player.ts';
import { Fill, when as time } from './fill.tsx';

/** Every file in packages/contracts/canned, by its name. Vite finds them, so there is no list to keep. */
const files = import.meta.glob<{ view: View }>('../../../../packages/contracts/canned/*.ts');
const canned = Object.fromEntries(Object.entries(files).map(([path, load]) => [path.replace(/^.*\/|\.ts$/g, ''), load]));
const asked = new URLSearchParams(location.search);

export function Plain() {
  const name = asked.get('canned');
  return (
    <main>
      <nav><a href="?plain">Play</a> {Object.keys(canned).map((n) => <a key={n} href={`?plain&canned=${n}`}>{n} </a>)}</nav>
      {name === null ? <Reign seed={Number(asked.get('seed') ?? 1)} /> : canned[name] ? <Still name={name} /> : <p>There is no canned view called {name}.</p>}
    </main>
  );
}
function Still({ name }: { name: string }) {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => { void canned[name]!().then((m) => setView(m.view)); }, [name]);
  return view && <Everything v={view} />;
}

const SETUP: Save['setup'] = { first: true, lastNight: [], rivals: 0 };
/** One reign. The rules run in their worker, and this page holds the acts, because a save is the seed and the acts. */
function Reign({ seed }: { seed: number }) {
  const player = useRef<Player | null>(null), stop = useRef(false), box = useRef<HTMLTextAreaElement>(null);
  const [turn, setTurn] = useState<Turn | null>(null), [save, setSave] = useState<Save | null>(null);
  const [today, setToday] = useState<View | null>(null), [busy, setBusy] = useState(true), [broke, setBroke] = useState<string | null>(null);

  const ask = async (question: (p: Player) => Promise<Turn>, after: (t: Turn) => Save) => {
    document.documentElement.dataset.settled = 'false';
    setBusy(true);
    setBroke(null);
    stop.current = false;
    try {
      const t = await question(player.current!);
      setTurn(t);
      setSave(after(t));
      document.documentElement.dataset.now = String(t.view.now);
    } catch (e) { setBroke(e instanceof Error ? e.message : String(e)); }
    setToday(null);
    setBusy(false);
    document.documentElement.dataset.settled = 'true';
  };
  useEffect(() => {
    const p = rules();
    player.current = p;
    void ask((x) => x.begin(seed, SETUP), (t) => ({ build: BUILD, seed, setup: SETUP, acts: [], hash: t.hash }));
    return () => p.close();
  }, [seed]);

  const eachDay = async (v: View): Promise<boolean> => {
    setToday(v);
    await new Promise((ok) => setTimeout(ok, 0));
    return stop.current;
  };
  const commit = (a: Act) => void ask((p) => p.act(a, eachDay), (t) => ({ ...save!, acts: [...save!.acts, t.act ?? a], hash: t.hash }));
  const open = () => {
    let kept: Save;
    try { kept = JSON.parse(box.current!.value) as Save; } catch { setBroke('This is no copy of a reign.'); return; }
    void ask((p) => p.open(kept), (t) => {
      if (t.hash !== kept.hash) setBroke('These rules made another world of the same acts.');
      return { ...kept, hash: t.hash };
    });
  };
  return (
    <>
      <p role="status">{busy ? `The world moves. ${today ? time(today.now) : ''}` : 'It is your turn.'} {busy && today && <button onClick={() => { stop.current = true; }}>Stop</button>}</p>
      {broke && <pre role="alert">{broke}</pre>}
      {turn && <Everything v={turn.view} said={turn.ledger} doing={{ busy, commit, acts: turn.acts }} />}
      {save && turn && (
        <section aria-label="Copy">
          <h2>Copy</h2>
          <p>Seed {save.seed}, {save.acts.length} acts. The world is <code>{turn.hash}</code>.</p>
          <label>The copy as text <textarea ref={box} rows={4} cols={100} key={turn.hash} defaultValue={JSON.stringify(save)} /></label>
          <button onClick={open} disabled={busy}>Open the copy</button>
        </section>
      )}
    </>
  );
}

interface CanDo { busy: boolean; commit: (a: Act) => void; acts: number }
function Everything({ v, said = [], doing }: { v: View; said?: Line[]; doing?: CanDo }) {
  const name = (ref: Ref) => v.names[ref] ?? `(${ref} has no name)`;
  const claim = <T,>(c: Claim<T> | null, say: (value: T) => string) => (c ? `${say(c.value)}, ${c.saidBy ? `says ${name(c.saidBy)}` : 'seen by you'}` : 'nobody has counted');
  return (
    <>
      <h1>{typeof v.at === 'string' ? name(v.at) : 'on the road'}, {time(v.now)}</h1>
      <p>Day {v.date.day} of month {v.date.month}, {v.date.season}, year {v.date.year}. You are {v.me.name}. Gear: {v.gear}. Riders at home: {v.riders.free}.</p>

      {v.woken && <p>Woken by {v.woken.by ? name(v.woken.by) : 'nobody'}. <Said l={v.woken.news} name={name} /> It came on {time(v.woken.came)}.</p>}
      {v.captive && <p>You are held by {name(v.captive.by)}.</p>}
      {v.pause && <p>It is midwinter.</p>}
      <Now s={v.scene} name={name} claim={claim} />
      <List title="What waits" of={v.matters} show={(m) => <><Said l={m.line} name={name} />{m.at && ` At ${name(m.at)}.`} {claim(m.due, (at) => `Until ${time(at)}`)}. {m.nearest ? `Nearest: ${name(m.nearest)}.` : ''}</>} />
      <List title="What can be done" of={v.can} show={(f, i) => (
        <><Doing f={f} name={name} />{doing && <Fill key={`${doing.acts}/${i}`} v={v} f={f} name={name} title={`${i + 1}. ${f.verb}`} busy={doing.busy} commit={doing.commit} />}</>
      )} />
      <List title="Meanwhile" of={v.meanwhile} show={(l) => <Said l={l} name={name} />} />
      <List title="Ahead" of={v.strip} show={(p) => <>{time(p.at)}: <Said l={p.label} name={name} /></>} />
      <List title="At the table" of={v.table} show={(f) => (f ? `${f.name}, ${f.age}` : 'an empty stool')} />
      <List title="People" of={v.people} show={(p) => `${p.who.name}, ${p.who.age}, ${p.post ?? 'no post'}. ${claim(p.at, name)}. Posture: ${p.who.bearing.pose}. Wears: ${p.who.wears.map((w) => w.what).join(', ') || 'nothing special'}.`} />
      <List title="Places" of={v.places} show={(p) => `${p.name}. ${claim(p.whose, (w) => (w ? name(w) : 'nobody rules it'))}. ${claim(p.garrisoned, (g) => (g ? 'soldiers stand there' : 'no soldiers'))}.`} />
      <List title="Roads" of={v.roads} show={(r) => `${name(r.a)} to ${name(r.b)}, ${r.kind}. Days in summer: ${r.days.summer}. ${r.days.winter === null ? 'Shut in winter' : `In winter: ${r.days.winter}`}.`} />
      <List title="Bands" of={v.bands} show={(b) => `${name(b.whose)}: ${claim(b.men, String)}, ${claim(b.at, name)}`} />
      <List title="Said and promised" of={v.vows} show={(x) => `${x.text} (${x.state.value})`} />
      {said.length > 0 && <List title="Ledger" of={said} show={(l) => <><Said l={l} name={name} /> {l.at !== null && l.at !== undefined && `(${time(l.at)})`}</>} />}
      <List title="The hem" of={v.hem} show={(p) => p.caption.text} />
      <details><summary>The whole View</summary><pre>{JSON.stringify(v, null, 2)}</pre></details>
    </>
  );
}

type Naming = { name: (ref: Ref) => string; claim: <T>(c: Claim<T> | null, say: (value: T) => string) => string };
function Now({ s, name, claim }: { s: View['scene'] } & Naming) {
  if (s.kind === 'map') return null;
  if (s.kind === 'meeting') return (
    <>
      <List title={`Before you: ${s.who.map(name).join(', ')} (${s.venue})${s.leaving ? '. Looking at the door' : ''}`} of={s.said} show={(l) => <Said l={l} name={name} />} />
      {s.visit && <List title={`You are with ${s.visit.what}`} of={s.visit.signs} show={(x) => <Said l={x.line} name={name} />} />}
      {s.visit && s.visit.matters.length > 0 && <List title="Waiting for a word of yours" of={s.visit.matters} show={(m) => <><Said l={m.line} name={name} /> <Said l={m.otherwise} name={name} /></>} />}
      {s.behind && <List title="Who stands behind whom" of={s.behind} show={(b) => `Behind ${name(b.of)}: ${b.who ? name(b.who) : 'others'}. ${b.men ? claim(b.men, String) : ''}`} />}
    </>
  );
  if (s.kind === 'muster') return <List title={`The muster. Missing: ${s.missing.map(name).join(', ') || 'nobody'}`} of={s.came} show={(c) => `${name(c.standard)}: ${claim(c.men, String)}`} />;
  if (s.kind === 'field') return (
    <>
      <List title={`The field, ${s.phase}, breath ${s.breath}. You stand: ${s.mine ?? 'nowhere'}. Riders left: ${s.ridersLeft}`} of={s.see} show={(p) => `${p.side}, ${p.part}: ${p.stance} (${p.how}, ${time(p.asOf)})`} />
      <List title="Told" of={s.told} show={(t) => `${t.part}, ${t.captain ? name(t.captain) : 'no captain'}: ${t.say ? t.say.aim : 'nothing'}`} />
      {s.heard && <p><Said l={s.heard} name={name} /></p>}
    </>
  );
  return (
    <>
      <List title={`The end: ${s.stage}`} of={s.said} show={(l) => <Said l={l} name={name} />} />
      <List title="What they did" of={s.did} show={(d) => `${name(d.who)}: ${d.how}${d.at ? ` at ${name(d.at)}` : ''}`} />
    </>
  );
}
function List<T>({ title, of, show }: { title: string; of: readonly T[]; show: (item: T, i: number) => React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      {of.length === 0 ? <p>Nothing yet.</p> : <ul>{of.map((item, i) => <li key={i}>{show(item, i)}</li>)}</ul>}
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
