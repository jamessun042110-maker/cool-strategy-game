/** A land that was pressed: whose it is, what you know of it and from whom, and what you can do there. */
import type { PlaceId, View } from '@holds/contracts';
import { draftKey, keyOf } from '../game/draft.ts';
import { openLeaf, useView } from '../game/store.ts';
import { plain } from '../plainly.ts';
import { nameOf, typeset, whose } from '../say.ts';
import { HOME, MAP, MATTER, cap } from '../words.ts';
import { Doables, Figure } from '../table/bits.tsx';
import { ofPlace, senders } from '../table/find.ts';
import { BackToDay } from './Home.tsx';
import { landId, landOf, toldOf } from './world.ts';

export function Land({ id }: { id: PlaceId }) {
  const v = useView(), land = landOf(landId(id)), p = v.places.find((x) => landId(x.id) === landId(id)), is = plain(v).isTo?.[id], known = plain(v).lands?.find((l) => l.id === landId(id));
  const forms = ofPlace(v, id), sent = senders(v, id), matters = v.matters.filter((m) => m.at && landId(m.at) === landId(id));
  return (
    <section className="land-page" aria-labelledby="land">
      <h1 id="land" tabIndex={-1}>{land?.name ?? cap(p?.name ?? nameOf(v, id))}</h1>
      {is ? <p className="sub">{is.long.text}</p> : p && <p className="sub">{whose(v, p.whose, p.name)}</p>}
      {!is && toldOf(id) && <p>{typeset(toldOf(id)!)}</p>}
      {known?.tents && <Known v={v} n={known.tents.value} riders={known.riders?.value ?? null} claim={known.tents} />}
      {!known && p?.households && <Figure v={v} claim={p.households}>{MAP.houses(p.households.value)}</Figure>}
      {p?.holder && <Figure v={v} claim={p.holder}>{MAP.holder}: {nameOf(v, p.holder.value)}.</Figure>}
      {matters.length > 0 && <><h2>{MAP.waits}</h2><ul className="rows">{matters.map((m) => <li key={m.about}><button type="button" className="row" onClick={() => openLeaf({ kind: 'matter', id: m.about })}><b>{typeset(m.line.text)}</b></button></li>)}</ul></>}
      <h2>{HOME.do}</h2>
      {forms.length + sent.length === 0 && <p>{HOME.none}</p>}
      <Doables v={v} forms={forms} known={{ about: id }} />
      {sent.length > 0 && <ul className="rows">{sent.map((s) => <li key={s.who}><button type="button" className="row" onClick={() => openLeaf({ kind: 'sentence', form: keyOf(s.form), draft: draftKey(s.form, s.who, s.about), with: { to: [s.who], about: s.about } })}><b>{MATTER.sendWho(nameOf(v, s.who))}</b></button></li>)}</ul>}
      <BackToDay v={v} />
    </section>
  );
}
function Known({ v, n, riders, claim }: { v: View; n: number; riders: number | null; claim: NonNullable<NonNullable<ReturnType<typeof plain>['lands']>[number]['tents']> }) {
  return <Figure v={v} claim={claim}>{MAP.tents(n, riders)}</Figure>;
}
