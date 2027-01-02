/** The jobs you give out: what each decides, who wants it, and what is said for and against them. Taste's jobs.png is its measure. */
import { useState } from 'react';
import type { View } from '@holds/contracts';
import { closeLeaf, useView } from '../game/store.ts';
import { plain, type Job } from '../plainly.ts';
import { cap, JOBS } from '../words.ts';
import { face, nameOf, typeset } from '../say.ts';
import { Portrait } from '../table/Face.tsx';
import { Doables, Rows } from '../table/bits.tsx';
import type { Answer } from '../table/preview.ts';
import { Num } from './Num.tsx';

export function JobsPage({ id }: { id?: string | undefined }) {
  const v = useView(), jobs = plain(v).jobs, [open, setOpen] = useState(id ?? null);
  if (!jobs) return null;
  const is = jobs.all.find((j) => j.id === open) ?? jobs.all.find((j) => j.given === null) ?? jobs.all[0]!;
  return (
    <div className="two book jobs">
      <section className="list" aria-labelledby="jobs">
        <h1 id="jobs" tabIndex={-1}>{jobs.title}</h1>
        <p className="sub"><Num text={jobs.sub} /></p>
        <div className="entries">{jobs.all.map((j) => <button key={j.id} type="button" className="entry job" aria-current={j === is ? 'true' : undefined} onClick={() => setOpen(j.id)}><b>{j.name}</b><span>{typeset(j.given ?? j.line)}</span></button>)}{jobs.note && <p className="quiet">{jobs.note}</p>}</div>
        <button type="button" className="word back" onClick={closeLeaf}>← {JOBS.map}</button>
      </section>
      <One key={is.id} v={v} job={is} />
    </div>
  );
}
function One({ v, job }: { v: View; job: Job }) {
  const [more, setMore] = useState(false), other = v.can.filter((f) => f.verb === 'name' && !f.about.includes(v.me.id));
  const answers = job.answers.map((a): Answer => ({ form: null, act: a.act, says: a.says.text, whole: '', follows: a.follows?.text ?? null }));
  return (
    <article className="page-of" aria-labelledby="job">
      <h1 id="job">{job.ask}</h1>
      <p className="sub">{typeset(job.means)}</p>
      <ul className="wants">
        {job.who.map((p) => { const f = face(v, p.id); return (
          <li key={p.id}>
            <header><Portrait face={f} w={112} h={136} venue="hall" loose /><div><h2>{cap(nameOf(v, p.id))}</h2>{f && <small><Num text={JOBS.old(f.age)} /></small>}<p>{typeset(p.is)}</p></div></header>
            <small>{JOBS.pro}</small><p>{typeset(p.pro)}</p><small>{JOBS.con}</small><p>{typeset(p.con)}</p>
          </li>
        ); })}
      </ul>
      <div className="boxed words-of">
        {more ? <Doables v={v} forms={other} /> : <Rows v={v} answers={answers} />}
        {other.length > 0 && <ul className="rows"><li><button type="button" className="row" aria-expanded={more} onClick={() => setMore(!more)}><b>{JOBS.else}</b></button></li></ul>}
      </div>
    </article>
  );
}
