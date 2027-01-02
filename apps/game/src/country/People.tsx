/** *Your people*: who you are, whom you rule, who decides what, and who lives around you. It is the first page of a reign, and can be opened again at any time. */
import { useState } from 'react';
import { namingForm } from '../game/base.ts';
import { toAct } from '../game/draft.ts';
import { callYou, closeLeaf, commit, usePage, useView } from '../game/store.ts';
import { MONGOLIA } from '../which.ts';
import { NAME_LONG } from '../numbers.ts';
import { plain } from '../plainly.ts';
import { typeset } from '../say.ts';
import { AROUND, PEOPLE } from '../words.ts';
import { At, Country } from './Country.tsx';
import { Over } from './Home.tsx';
import { Num } from './Num.tsx';
import { around, home } from './world.ts';

const START = around([110.57, 48.1], 1445, 1340);

export function PeoplePage({ first }: { first: boolean }) {
  const v = useView(), b = plain(v).brief;
  if (!b) return null;
  return (
    <div className="two people">
      <Country v={v} frame={first ? START : home(v)} mute>
        {first ? AROUND.map(([at, name, what, wide, quiet], i) => (
          <At key={name} at={at} className={`around${quiet ? ' quiet' : ''}${i === 0 ? ' you' : ''}`} style={{ width: wide }}><b>{typeset(name)}</b>{what && <span>{what}</span>}</At>
        )) : <Over v={v} whole={false} pins={[]} />}
      </Country>
      <section className="words brief" aria-labelledby="people">
        <h1 id="people" tabIndex={-1}>{b.title.text}</h1>
        {b.sub && <p className="sub"><Num text={b.sub.text} /></p>}
        {b.parts.map((p, i) => (
          <div key={p.head.text}>
            <h2>{p.head.text}</h2>
            {p.says.map((l) => <p key={l.text}>{typeset(l.text)}</p>)}
            {i === 0 && <ul className="figures">{b.figures.map((f) => <li key={f.of.text}><b>{f.n.toLocaleString('en-GB')}</b> <span>{f.of.text}</span></li>)}</ul>}
          </div>
        ))}
        {first ? <Begin /> : <div className="begin"><button type="button" className="commit" autoFocus onClick={closeLeaf}>{PEOPLE.back}</button></div>}
      </section>
    </div>
  );
}
/** Your name, and the way into the first night. Whoever leaves the field empty gets the name that stands in it. */
function Begin() {
  const v = useView(), form = namingForm(v), doing = usePage((p) => p.doing !== null), [name, setName] = useState('');
  const go = () => { closeLeaf(); if (form) void commit({ ...toAct(v, form, { parts: {}, about: v.me.id }), words: name.trim() || PEOPLE.plain }); else if (MONGOLIA && name.trim()) void callYou(name.trim()); };
  return (
    <form className="begin" onSubmit={(e) => { e.preventDefault(); if (!doing) go(); }}>
      {(form || MONGOLIA) && <label>{PEOPLE.field}<input value={name} maxLength={NAME_LONG} placeholder={PEOPLE.plain} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} /></label>}
      <button type="submit" className="commit" disabled={doing}>{PEOPLE.begin}</button>
    </form>
  );
}
