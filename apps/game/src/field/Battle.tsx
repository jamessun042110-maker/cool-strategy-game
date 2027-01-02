/** One hour of a battle: the field with everybody on it, one sentence, one question, and what your men still have. Taste's battle-hour.png is its measure. */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { View } from '@holds/contracts';
import { isBare } from '../game/draft.ts';
import { noteError } from '../game/clicks.ts';
import { useDesk, useView } from '../game/store.ts';
import { dyeOf } from '../country/world.ts';
import { Num } from '../country/Num.tsx';
import type { Fight } from '../plainly.ts';
import { HIGH, brush } from '../scene/paint.ts';
import { useRoom } from '../scene/Scene.tsx';
import { typeset } from '../say.ts';
import { useFineness } from '../style/grow.ts';
import { answersOf } from '../table/preview.ts';
import { Doables, Rows } from '../table/bits.tsx';
import { FIGHT, TALK } from '../words.ts';
import { BROAD, paintBattle, standing } from './battle.ts';

export function BattlePage({ fight, leaf }: { fight: Fight; leaf: ReactNode }) {
  const v = useView();
  return <div className="two land fight"><Ground fight={fight} /><div className="words">{leaf ?? <Hour v={v} fight={fight} />}</div></div>;
}

function Ground({ fight }: { fight: Fight }) {
  const [ref, size] = useRoom(), canvas = useRef<HTMLCanvasElement>(null), fine = useFineness(), { plain } = useDesk().settings, key = JSON.stringify(fight.bands);
  useLayoutEffect(() => { if (size && canvas.current) try { paintBattle(brush(canvas.current, size, 'alder', BROAD), fight, dyeOf(fight.them)); } catch (e) { noteError(e, true); } }, [key, size?.w, size?.h, fine, plain]);
  const k = size ? size.h / HIGH : 1, left = size ? (size.w - BROAD * k) / 2 : 0;
  return (
    <section className="country ground" ref={ref} aria-label={FIGHT.field} style={{ '--his': dyeOf(fight.them) } as CSSProperties}>
      {!plain && <canvas ref={canvas} className="sewn" aria-hidden="true" />}<i className="edge" aria-hidden="true" />
      {size && <ul className="bands">{fight.bands.map((b) => { const { words: [x, y], wide } = standing(b, fight.bands); return <li key={b.name} className={`around${b.mine ? '' : ' his'}`} style={{ left: left + x * k, top: y * k, width: wide * k }}><b>{typeset(b.men === null ? b.name : FIGHT.band(b.name, b.men))}</b><span>{typeset(b.says)}</span></li>; })}</ul>}
    </section>
  );
}

function Hour({ v, fight }: { v: View; fight: Fight }) {
  const [more, setMore] = useState(false), given = answersOf(v, undefined), other = v.can.filter((f) => f.verb !== 'wait' && !(isBare(f) && given.some((a) => a.form === f)));
  return (
    <section className="day-page" aria-labelledby="who">
      <h1 id="who" tabIndex={-1}>{typeset(fight.title)}</h1>
      <p className="sub"><Num text={fight.sub} /></p>
      <p className="says">{typeset(fight.says)}</p>
      {fight.knows && <p className="knows">{typeset(fight.knows)}</p>}
      <h2>{fight.ask ?? TALK.do}</h2>
      <div className="boxed">
        {more ? <Doables v={v} forms={other} /> : <Rows v={v} answers={given} />}
        {other.length > 0 && <ul className="rows"><li><button type="button" className="row" aria-expanded={more} onClick={() => setMore(!more)}><b>{more ? TALK.answers : FIGHT.else}</b></button></li></ul>}
      </div>
      {fight.else && <p className="else">{typeset(fight.else)}</p>}
      <h2>{FIGHT.men}</h2>
      <table className="has men-have"><tbody>{fight.men.map((m) => <tr key={m.name} className={m.low ? 'low' : undefined}><th scope="row">{m.name}</th><td><Num text={m.has} /></td><td><Num text={m.how} /></td></tr>)}</tbody></table>
    </section>
  );
}
