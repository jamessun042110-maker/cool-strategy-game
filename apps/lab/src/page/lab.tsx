/** Type a code, and watch that person meet twelve situations. A second person can stand beside the first. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bearing, Code, Fn, Letter, SociType, Venue } from '@holds/contracts';
import { openFace } from '@holds/faces';
import type { FaceCanvas } from '@holds/faces';
import { between, inPosts } from '../life.ts';
import type { Between, InPost } from '../life.ts';
import { APART, LIFE, SCENES, WHO, playAll } from '../scenes.ts';
import type { Met, Scene } from '../scenes.ts';
import { FNS, LETTERS, ORDERS, TYPES, exchange, layers, mind, withStrain, withType } from '../stage.ts';
import type { Mind } from '../stage.ts';
import { WHERE, carries, curly, layer, made, parts, post, reasons, shown, two } from '../words.ts';
import { asText, given, keep, keyOf, kept, seen } from './answers.ts';
import type { Answer, Answers } from './answers.ts';

const PLACES: readonly Venue[] = ['hall', 'table', 'letter', 'road'];
/** Who stands here if the address names nobody: two people who differ in most things. */
const START: Code[] = ['SEE-CNHD', 'ESI-DNCH'];
/** Between two codes in the address. A private page passes on letters, digits and hyphens and nothing else. */
const AND = '-and-';

/** What somebody types, as a code. A type alone is not enough, because the letters are half of a person. */
function codeOf(text: string): Code | null {
  const [type, letters, strained, ...more] = text.trim().toUpperCase().split(/[\s-]+/);
  const code = [type, letters, strained].filter(Boolean).join('-');
  if (more.length > 0) return null;
  try { layers(code); return code; } catch { return null; }
}
/** What is wrong with it, in words. */
function wrong(text: string): string {
  const [type = '', letters = '', strained] = text.trim().toUpperCase().split(/[\s-]+/);
  if (!TYPES.includes(type as SociType)) return `"${type}" is not one of the sixteen types.`;
  if (!ORDERS.includes(letters)) return 'After the type come the letters D, C, N and H, each once, in the order that fits this person.';
  return `"${strained}" is not one of the eight functions F, S, E, R, I, T, P and L.`;
}
/** Everybody equally likely. The game deals them otherwise, by where somebody grew into their work. */
function anybody(): Code {
  const roll = crypto.getRandomValues(new Uint32Array(3)), any = <T,>(from: readonly T[], i: number): T => from[roll[i]! % from.length]!;
  return `${any(TYPES, 0)}-${any(ORDERS, 1)}${any(['', ...FNS.map((f) => `-${f}`)], 2)}`;
}
const fromAddress = (): Code[] => decodeURIComponent(location.hash.slice(1)).split(/,|-and-/i).map(codeOf).filter((c): c is Code => c !== null).slice(0, 2);

interface One { met: Met[]; posts: InPost[] }
/** `mindOf` is asked late, so that a mind which is not there yet spoils nothing but the answers. */
export function Lab({ mindOf, note }: { mindOf: () => Mind; note: string | null }) {
  const [codes, setCodes] = useState<Code[]>(() => { const there = fromAddress(); return there.length > 0 ? there : START; });
  const [answers, setAnswers] = useState<Answers>(kept);
  useEffect(() => { history.replaceState(null, '', `#${codes.join(AND)}`); }, [codes]);
  useEffect(() => { keep(answers); }, [answers]);
  const found = useMemo((): { all: One[]; pair: Between[] } | string => {
    try {
      const m = mindOf(), [a, b] = codes;
      return { all: codes.map((code) => ({ met: playAll(code, m), posts: inPosts(code, m) })), pair: a && b ? between(a, b, m) : [] };
    } catch (e) { return String((e as Error).message); }
  }, [codes, mindOf]);
  const put = (i: number, code: Code) => setCodes((all) => all.map((c, k) => (k === i ? code : c)));

  return (
    <main className={codes.length > 1 ? 'two' : 'one'}>
      <header>
        <h1>The Lab</h1>
        <p>Twelve situations, and one person in them. Everybody who steps in here has the same life, so whatever differs between two people comes from their code.</p>
        <p className="life">{LIFE}</p>
        <p>{APART}</p>
        {note && <p className="note">{note}</p>}
      </header>
      <div className="people">
        {codes.map((code, i) => <Person key={i} code={code} nth={i} put={(c) => put(i, c)} away={codes.length > 1 ? () => setCodes((all) => all.filter((_, k) => k !== i)) : null} />)}
        {codes.length === 1 && <button className="beside" onClick={() => setCodes([codes[0]!, codes[0]!])}>Set a second person beside them, and change one thing</button>}
      </div>
      {typeof found === 'string' ? <p className="note">Nobody can answer yet. {found}</p> : <>{PLACES.map((where) => (
        <section key={where} aria-label={WHERE[where]}>
          <h2>{WHERE[where]}</h2>
          {SCENES.filter((s) => s.where === where).map((scene) => {
            const here = found.all.map((one) => one.met.find((x) => x.scene.id === scene.id)!);
            return <Row key={scene.id} scene={scene} met={here} answers={answers} say={(key, a) => setAnswers((all) => ({ ...all, [key]: a }))} />;
          })}
        </section>
      ))}
      <Posts codes={codes} all={found.all.map((one) => one.posts)} />
      {found.pair.length > 0 && <Two codes={codes} pair={found.pair} />}</>}
      <Copy answers={answers} forget={() => setAnswers({})} />
    </main>
  );
}

function Person({ code, nth, put, away }: { code: Code; nth: number; put: (code: Code) => void; away: (() => void) | null }) {
  const [text, setText] = useState<string>(code);
  useEffect(() => { setText(code); }, [code]);
  const good = codeOf(text), l = layers(code), who = nth === 0 ? 'the first person' : 'the second person';
  const change = (typed: string) => { setText(typed); const c = codeOf(typed); if (c && c !== code) put(c); };
  const letterAt = (i: 1 | 2 | 3 | 4, to: Letter) => put(exchange(code, i, (l.letters.indexOf(to) + 1) as 1 | 2 | 3 | 4));
  return (
    <div className="person">
      <label className="code">
        <span>Code of {who}</span>
        <input value={text} onChange={(e) => change(e.target.value)} spellCheck={false} autoCapitalize="characters" autoComplete="off" aria-invalid={!good} />
      </label>
      {!good && <p className="wrong" role="status">{wrong(text)}</p>}
      <dl className="parts">
        {parts(code).map((p, i) => (
          <div key={p.part}>
            <dt>{p.part}</dt>
            <dd>
              {i === 0 && <select aria-label={`Type of ${who}`} value={l.type} onChange={(e) => put(withType(code, e.target.value as SociType))}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>}
              {i > 0 && i < 5 && <select aria-label={`${p.part} of ${who}`} value={l.letters[i - 1]} onChange={(e) => letterAt(i as 1 | 2 | 3 | 4, e.target.value as Letter)}>{LETTERS.map((x) => <option key={x}>{x}</option>)}</select>}
              {i === 5 && <select aria-label={`Strained function of ${who}`} value={l.strained ?? ''} onChange={(e) => put(withStrain(code, (e.target.value || null) as Fn | null))}><option value="">none</option>{FNS.map((f) => <option key={f}>{f}</option>)}</select>}
              <span>{p.does}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="do">
        <button onClick={() => put(anybody())} aria-label={`Anybody, as ${who}`}>Anybody</button>
        {away && <button onClick={away} aria-label={`Send ${who} away`}>Send away</button>}
      </p>
    </div>
  );
}

function Row({ scene, met, answers, say }: { scene: Scene; met: Met[]; answers: Answers; say: (key: string, a: Answer) => void }) {
  const alike = met.length === 2 && met[0]!.code !== met[1]!.code && JSON.stringify(shown(met[0]!)) === JSON.stringify(shown(met[1]!));
  return (
    <article aria-label={scene.title}>
      <div className="stands">
        <h3>{scene.title}</h3>
        <p>{curly(scene.stands)}</p>
        <p className="you">{curly(scene.you)}</p>
        {alike && <p className="alike">Both of them do the same.</p>}
      </div>
      {met.map((m, i) => {
        const key = keyOf(m.code, scene);
        return <Seen key={i} met={m} both={met.length > 1} a={answers[key] ?? { code: m.code, scene: scene.id, rings: null, remark: '', seen: '' }} say={(a) => say(key, { ...a, seen: seen(m) })} />;
      })}
    </article>
  );
}

function Seen({ met, both, a, say }: { met: Met; both: boolean; a: Answer; say: (a: Answer) => void }) {
  const { holds, says, does, gaps, after, ofYou } = shown(met), name = `${met.scene.title}, ${met.code}`;
  const press = (rings: 'true' | 'false') => say({ ...a, rings: a.rings === rings ? null : rings });
  return (
    <div className={holds ? 'seen' : 'seen letter'}>
      {holds && <Portrait bearing={met.bearing} venue={met.scene.where} says={holds} />}
      <div>
        {both && <p className="whose">{met.code}</p>}
        {holds && <p className="posture">{holds}</p>}
        {says && <p className="says">{curly(says)}</p>}
        <p className="does">{does}</p>
        {gaps.length > 0 && <dl className="gaps">{gaps.map((g) => <div key={g.gap}><dt>{g.gap}</dt><dd>{g.with}</dd></div>)}</dl>}
        <p className="stays">{after}</p>
        {ofYou && <p className="stays">{curly(ofYou)}</p>}
        <details>
          <summary aria-label={`Why? ${name}`}>Why?</summary>
          {met.why && <p>Asked why, they would say: {curly(`"${met.why}"`)}</p>}
          <p>{layer(met)}</p>
          <ul>
            {reasons(met).map((r) => <li key={r}>{r}</li>)}
          </ul>
          <p>{carries(met)}</p>
          <p>What you did is made of: {met.charges.map((c) => made(c, WHO)).join('; ')}.</p>
        </details>
        <div className="judge">
          <button aria-pressed={a.rings === 'true'} aria-label={`Rings true: ${name}`} onClick={() => press('true')}>Rings true</button>
          <button aria-pressed={a.rings === 'false'} aria-label={`Rings false: ${name}`} onClick={() => press('false')}>Rings false</button>
          {(a.rings !== null || a.remark) && <textarea rows={2} aria-label={`Your remark: ${name}`} placeholder={a.rings === 'false' ? 'What would they do instead?' : 'Anything to add?'} value={a.remark} onChange={(e) => say({ ...a, remark: e.target.value })} />}
        </div>
      </div>
    </div>
  );
}

/** One face for every code, because a face means nothing. Only how it is held comes from Mind. */
const FACE = { id: WHO, name: '', they: 'she', seed: 22, age: 34, people: 'n:river', wears: [] } as const;
const SIZE = { w: 112, h: 163 } as const;
function Portrait({ bearing, venue, says }: { bearing: Bearing; venue: Venue; says: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), open = useRef<FaceCanvas>(null);
  useEffect(() => { const face = openFace(canvas.current!); open.current = face; return () => face.close(); }, []);
  useEffect(() => { open.current?.show({ ...FACE, wears: [], bearing }, { ...SIZE, venue, look: bearing.at ? 0.6 : null, still: true }); }, [bearing, venue]);
  return <canvas ref={canvas} className="face" role="img" aria-label={says} style={{ width: SIZE.w, height: SIZE.h }} />;
}

function Posts({ codes, all }: { codes: Code[]; all: InPost[][] }) {
  return (
    <section aria-label="In a post">
      <h2>In a post</h2>
      <p className="lead">No post is closed to anybody. This is what each would cost them, and what the fourth letter leaves undone in it.</p>
      <table>
        <thead><tr><th scope="col">Post</th>{codes.map((c, i) => <th scope="col" key={i}>{c}</th>)}</tr></thead>
        <tbody>{all[0]!.map((p, row) => <tr key={p.job}><th scope="row">{post(p).job}</th>{all.map((of, i) => <td key={i} data-of={codes.length > 1 ? codes[i] : undefined}>{post(of[row]!).text}</td>)}</tr>)}</tbody>
      </table>
    </section>
  );
}
function Two({ codes: [a, b], pair }: { codes: Code[]; pair: Between[] }) {
  return (
    <section aria-label="Between the two">
      <h2>Between the two</h2>
      <p className="lead">First impressions mislead. What the first two letters do to each other holds for three months, and then the types and the second letters decide.</p>
      <table>
        <thead><tr><th scope="col">When</th><th scope="col">{a} with the other</th><th scope="col">{b} with the other</th><th scope="col">One job together goes</th></tr></thead>
        <tbody>{pair.map((x) => { const t = two(x); return <tr key={x.when}><th scope="row">{t.when}</th><td data-of={a}>{t.there}</td><td data-of={b}>{t.back}</td><td data-of="One job">{t.pace}</td></tr>; })}</tbody>
      </table>
    </section>
  );
}

function Copy({ answers, forget }: { answers: Answers; forget: () => void }) {
  const [done, setDone] = useState(false);
  const all = given(answers), text = asText(answers, SCENES);
  useEffect(() => { setDone(false); }, [text]);
  if (all.length === 0) return <footer><p>Press <i>Rings true</i> or <i>Rings false</i> wherever you have an opinion. Your answers gather here, and you can send them back in one piece.</p></footer>;
  const copy = () => { navigator.clipboard.writeText(text).then(() => setDone(true), () => { document.querySelector<HTMLTextAreaElement>('footer textarea')?.select(); }); };
  return (
    <footer>
      <h2>Your answers</h2>
      <p>{all.length === 1 ? 'One answer' : `${all.length} answers`}. Copy them and paste them into the chat.</p>
      <textarea readOnly rows={Math.min(16, text.split('\n').length + 1)} value={text} aria-label="All your answers" />
      <p className="do"><button onClick={copy}>{done ? 'Copied' : 'Copy my answers'}</button> <button onClick={forget}>Throw them away</button></p>
    </footer>
  );
}
