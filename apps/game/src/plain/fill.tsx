/** One form as a real form: a list for every part, and a button. Whatever is left alone stays open. No verb has code of its own. */
import { useState } from 'react';
import type { Act, Form, Goal, Ref, Sentence, Stock, View } from '@holds/contracts';

const STOCKS: readonly Stock[] = ['grain', 'silver', 'hands'];
const TELL = ['when-done', 'when-changed', 'on-the-day'] as const;
interface Picked {
  to: Act['to']; aim?: number; about?: number; by?: number; doNot?: number; ifThen?: number; tellMe?: number; why?: number;
  give?: number; want?: number; claim?: number; until?: number; amount?: number; stock: Partial<Record<Stock, number>>; bands: number[]; people: number[];
}
const fresh = (f: Form): Picked => ({ to: f.to.length === 1 ? f.to : [], stock: {}, bands: [], people: [] });

/** What was picked as an act. A form with one aim, one thing it can be about or one goal needs no choice for it. */
export function actOf(v: View, f: Form, p: Picked, now = v.now): Act {
  if (f.again) return f.again;
  const one = <T,>(from: readonly T[] | undefined, i: number | undefined, must = false): T | null => from?.[i ?? (must ? 0 : -1)] ?? null;
  const has = (part: Form['parts'][number]) => f.parts.includes(part), about = one(f.about, p.about, f.verb !== 'go' && f.verb !== 'see' && f.aims.length === 0);
  const aim = one(f.aims, p.aim, f.verb !== 'go' || has('aim')), goal = (from: Goal[] | undefined, i: number | undefined, must: boolean): Goal[] => {
    const g = one(from, i, must);
    return g ? [g.n === undefined || p.amount === undefined ? g : { ...g, n: Math.max(1, Math.min(g.n, p.amount)) }] : [];
  };
  const sign = one(f.goals?.sign, p.ifThen), gives = ['promise', 'swear', 'offer', 'share', 'threaten'].includes(f.verb);
  const say: Sentence | null = aim && {
    aim, about: has('about') ? one(f.about, p.about) : null, at: null, by: has('by') && p.by !== undefined ? now + p.by * 1440 : null,
    means: { stock: p.stock, bands: p.bands.map((i) => f.means!.bands[i]!), people: p.people.map((i) => f.means!.people[i]!) },
    doNot: one(f.nots, p.doNot), ifThen: sign && { sign, then: 'come-back' }, tellMe: has('tellMe') ? one(TELL, p.tellMe) : null, why: one(f.goals?.why, p.why), left: [],
  };
  const claims = one(f.goals?.claim, p.claim, about === null);
  return {
    by: v.me.id, verb: f.verb, to: p.to, venue: f.venue, at: f.at, before: f.seenBy, about: say && has('about') ? say.about : about, say,
    give: goal(f.goals?.give, p.give, gives), want: goal(f.goals?.want, p.want, false), until: one(f.untils, p.until), ...(f.verb === 'tell' && claims ? { claims } : {}),
  };
}

export function Fill({ v, f, title, name, busy, commit }: { v: View; f: Form; title: string; name: (ref: Ref) => string; busy: boolean; commit: (a: Act) => void }) {
  const [p, setP] = useState<Picked>(() => fresh(f));
  const set = (more: Partial<Picked>) => setP((x) => ({ ...x, ...more }));
  const goal = (g: Goal | string): string => (typeof g === 'string' ? name(g as Ref) : `${name(g.who)}${g.not ? ' not' : ''} ${g.that} ${g.n ?? ''} ${g.what ? name(g.what) : ''}`.replace(/ +/g, ' ').trim());
  const pick = (label: string, key: 'aim' | 'about' | 'doNot' | 'ifThen' | 'tellMe' | 'why' | 'give' | 'want' | 'claim' | 'until', from: readonly string[] | undefined) =>
    from && from.length > 0 && (
      <label key={key}>{label} <select aria-label={label} value={p[key] ?? ''} onChange={(e) => { const { [key]: _, ...rest } = p; setP(e.target.value === '' ? rest : { ...rest, [key]: Number(e.target.value) }); }}>
        <option value="">left open</option>
        {from.map((x, i) => <option key={i} value={i}>{x}</option>)}
      </select> </label>
    );
  const tick = (label: string, from: readonly string[], on: (i: number) => boolean, flip: (i: number) => void) => from.length > 0 && (
    <fieldset><legend>{label}</legend>{from.map((x, i) => <label key={i}><input type="checkbox" checked={on(i)} onChange={() => flip(i)} /> {x} </label>)}</fieldset>
  );
  const has = (part: Form['parts'][number]) => f.parts.includes(part), flipped = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const amounts = [...(f.goals?.give ?? []), ...(f.goals?.want ?? [])].some((g) => (g.n ?? 0) > 1);
  return (
    <form aria-label={title} onSubmit={(e) => { e.preventDefault(); commit(actOf(v, f, p)); }}>
      {tick((f.upTo ?? 1) > 1 ? `To, ${f.upTo} at most` : 'To', f.to.map(name), (i) => p.to.includes(f.to[i]!), (i) => set({ to: (f.upTo ?? 1) > 1 ? flipped(p.to, f.to[i]!) : [f.to[i]!] }))}
      {pick('Aim', 'aim', f.aims)}
      {pick('About', 'about', f.about.map(name))}
      {has('by') && <label>By, in days <input type="number" min={1} max={360} value={p.by ?? ''} onChange={(e) => set(e.target.value ? { by: Number(e.target.value) } : { by: undefined! })} /> </label>}
      {has('means') && f.means && STOCKS.filter((k) => (f.means!.stock[k] ?? 0) > 0).map((k) => (
        <label key={k}>With {k}, {f.means!.stock[k]} at most <input type="number" min={0} max={f.means!.stock[k]} value={p.stock[k] ?? ''} onChange={(e) => set({ stock: { ...p.stock, [k]: Number(e.target.value) } })} /> </label>
      ))}
      {has('means') && f.means && tick('With the bands', f.means.bands.map(name), (i) => p.bands.includes(i), (i) => set({ bands: flipped(p.bands, i) }))}
      {has('means') && f.means && tick('With', f.means.people.map(name), (i) => p.people.includes(i), (i) => set({ people: flipped(p.people, i) }))}
      {has('doNot') && pick('Do not', 'doNot', f.nots?.map((n) => `${n.aim} ${n.about ? name(n.about) : ''}`))}
      {has('ifThen') && pick('Come back if', 'ifThen', f.goals?.sign?.map(goal))}
      {has('tellMe') && pick('Tell me', 'tellMe', TELL)}
      {has('why') && pick('Because', 'why', f.goals?.why?.map(goal))}
      {pick('Give', 'give', f.goals?.give?.map(goal))}
      {pick('Want', 'want', f.goals?.want?.map(goal))}
      {amounts && <label>How much <input type="number" min={1} value={p.amount ?? ''} onChange={(e) => set(e.target.value ? { amount: Number(e.target.value) } : { amount: undefined! })} /> </label>}
      {pick('Say it is so', 'claim', f.goals?.claim?.map(goal))}
      {pick('Until', 'until', f.untils?.map((u) => (typeof u === 'number' ? when(u) : goal(u))))}
      <button disabled={busy || !!f.blocked || (f.to.length > 0 && p.to.length === 0)}>{title}</button>
    </form>
  );
}
const two = (n: number) => String(n).padStart(2, '0');
export const when = (at: number) => `day ${Math.floor(at / 1440) + 1}, ${two(Math.floor((at % 1440) / 60))}:${two(at % 60)}`;
