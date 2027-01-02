/** The book in words. Keys and slots become sentences here whenever somebody reads, so that better words reach old books too. */
import type { Came, Entry, Gap, Int, Minute, Note, PersonId, Ref, Sheet, Sort, Told, Vow, Written } from '@holds/contracts';
import { spelled } from '../caption.ts';
import { DAY, leaderOf, MONTH, uniq, YEAR, type S } from '../look.ts';
import { twins, type Words } from './notes.ts';

const mod = (a: Int, b: Int): Int => ((a % b) + b) % b;
const upper = (text: string): string => text.replace(/(^|[.?!:]\s+["“]?)(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
/** A comma that closes "Waskoc, your storekeeper," goes where another sign follows. */
const tidy = (text: string): string => upper(text.replace(/,(?=\s*[,.:;?!])/g, '').replace(/\s+([,.:;?!])/g, '$1'));
/** Up to twelve in words, and above that in figures, because nobody reads "one thousand six hundred and eighty" quickly. */
const count = (n: Int): string => (n <= 12 ? spelled(n) : null) ?? String(n);

const HEAVY = /^book\.came\.(?:war\.called|siege\.set|raid\.done|place\.|yielded|person\.(?:died|taken)|league\.made|people\.accepted|ruler\.under|border\.|title\.|moved-house|starved|claim\.made|call\.)/;
/** The beginning of a sentence, when it stands in the middle of another. */
const small = (x: string): string => x.replace(/^(?:The|An?|You|Your|Riders|Several|People|There|Nobody|Somebody|It|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve)\b/, (w) => w.toLowerCase());
const WAR: readonly (string | undefined)[] = ['take', 'raid', 'burn', 'chase', 'cross', 'escort', 'guard'], CAMP: readonly (string | undefined)[] = ['build', 'collect', 'feed', 'count', 'open', 'spend', 'hold'];
function sortsOf(e: Entry): Sort[] {
  const { verb, say } = e.act, all: Sort[] = e.how === 'left' ? ['left'] : [];
  if (e.how === 'came') return [/^book\.came\.person\./.test(e.is.key) ? 'people' : 'war'];
  if (verb === 'call' || verb === 'yield' || verb === 'go' || (verb === 'order' && WAR.includes(say?.aim))) all.push('war');
  if (verb === 'share' || (verb === 'order' && CAMP.includes(say?.aim))) all.push('camp');
  if (verb === 'promise' || verb === 'swear' || verb === 'threaten') all.push('promise');
  if (verb === 'judge') all.push('judgement');
  return all.length > 0 ? all : ['people'];
}

/** One entry is told from top to bottom, and only the first time it says who somebody is. */
export function telling(words: Words, s: S, e: Entry, over: boolean, begins?: Sheet['begins']): Written {
  const you = leaderOf(s), { court, land, rivals } = s.slices, met = new Set<PersonId>();
  const line = (key: string, slots: Record<string, string | null> = {}): string | null => {
    const text = words.get(`book.${key}`)?.text.replace(/\{(\w+)\}/g, (gap, slot: string) => slots[slot] ?? gap);
    return text && !text.includes('{') ? text : null;
  };
  /** In a country that exists, powers are called after their people: the Merkits. */
  const ours = (w: { name: string } | undefined): string | undefined => (w && begins ? line('of-power', { name: w.name }) ?? w.name : w?.name);
  const named = (ref: string): string | null => (ref.startsWith('p:') ? court.people[ref as PersonId]?.name : ref.startsWith('l:') ? land.places[ref as never]?.name : ours(rivals.powers[ref as never] as { name: string } | undefined)) ?? null;
  const all = (list: readonly string[]): string => (list.length < 2 ? list[0] ?? '' : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
  const job = (post: string): string | null => line(`job.${post.slice(2).split('@')[0]}`);
  const goods = (sign: string): string | null => {
    const parts = sign.split('+').map((x) => {
      const [what, n] = x.slice(2).split(' ') as [string, string], one = n === '1' ? '.one' : n === '0' ? '.none' : '';
      const said = [`book.goods.${what}${one}`, `phrase.stock.${what}${one}`, `book.goods.${what}`, `phrase.stock.${what}`].map((k) => words.get(k)?.text).find((t) => t);
      return said?.replace('{n}', count(Number(n))) ?? null;
    });
    return parts.every((x) => x !== null) ? all(parts as string[]) : null;
  };
  /** In a country that exists the year changes with January, and elsewhere with the spring. */
  const year = (at: Minute): Int => (begins ? begins.year + Math.floor((Math.floor(at / MONTH) + begins.month - 1) / 12) : Math.floor(at / YEAR) + 1);
  /** "12 April". The year stands there only if it is another one. */
  function day(at: Minute): string {
    const month = words.get(`month.${Math.floor(mod(at, YEAR) / MONTH) + 1}`)?.text ?? '';
    return `${Math.floor(mod(at, MONTH) / DAY) + 1} ${month}${year(at) === year(e.at) ? '' : ` ${line(begins ? 'year.real' : 'year', { n: String(year(at)) }) ?? ''}`}`;
  }
  function role(sign: string | undefined): string | null {
    const [key, ...refs] = (sign ?? '').split(' '), [a, b] = refs;
    return key ? line(`role.${key}`, { job: a?.startsWith('j:') ? job(a) : null, at: named((a?.startsWith('j:') ? b : a) ?? ''), of: named(b ?? a ?? '') }) : null;
  }
  /** `plain`: nothing but the name. */
  function person(who: PersonId, plain = false): string {
    const name = who === you ? 'you' : named(who) ?? line('somebody') ?? '', is = plain || who === you || met.has(who) ? null : role(e.roles?.[who]);
    met.add(who);
    return is ? `${name}, ${is},` : name;
  }
  /** A part of a place is not the whole of it: the field at Blue Lake. */
  const spot = (what: string): string | null => { const [at, part] = what.split('/'), name = named(at!); return (part && name ? line(`part.${part}`, { at: name }) : null) ?? name; };
  function goal(sign: string): string | null {
    const [key, who, what, n] = sign.slice(2).split(' ') as [string, string, string, string];
    return line(key.slice(5), { who: who.startsWith('p:') ? person(who as PersonId) : named(who), at: spot(what), other: what.startsWith('p:') ? person(what as PersonId) : spot(what), goods: what.startsWith('s:') ? goods(n === '-' ? `${what} 0` : `${what} ${n}`) : null, job: what.startsWith('j:') ? job(what) : null, title: what.startsWith('h:') ? line(`title.${what.slice(2)}`) : null });
  }
  function value(slot: string, slots: Record<string, string>, after: string): string | null {
    const [, root, form] = /^(.*?)(He|Him|His|Was|Name)?$/.exec(slot)!, v = slots[root!];
    if (v === undefined) return null;
    if (form && v.startsWith('p:')) {
      if (v.includes('+')) return form === 'Name' ? null : { He: 'they', Him: 'them', His: 'their', Was: 'were' }[form as 'He']!;
      const she = court.people[v as PersonId]?.sex === 'f', mine = v === you;
      return form === 'Name' ? person(v as PersonId, true) : { He: mine ? 'you' : she ? 'she' : 'he', Him: mine ? 'you' : she ? 'her' : 'him', His: mine ? 'your' : she ? 'her' : 'his', Was: mine ? 'were' : 'was' }[form as 'He']!;
    }
    if (v.startsWith('p:')) return v.includes('+') ? all(v.split('+').map((p, _, { length }) => person(p as PersonId, length > 2))) : person(v as PersonId, after.startsWith("'"));
    if (v.startsWith('#')) return count(Number(v.slice(1)));
    if (v.startsWith('@')) return day(Number(v.slice(1)));
    if (v.startsWith('k:')) return words.get(v.slice(2))?.text.replace(/\{(\w+)\}/g, (_, x: string) => value(x, slots, '') ?? '') ?? null;
    if (v.startsWith('g:')) return goal(v);
    if (v.startsWith('s:')) return goods(v);
    if (v.startsWith('j:')) return job(v);
    return named(v);
  }
  function text(x: Pick<Note, 'key' | 'slots'>): string | null {
    const raw = words.get(x.key)?.text;
    if (!raw) return null;
    let whole = true;
    const out = raw.replace(/\{(\w+)\}/g, (_, slot: string, i: number) => { const v = value(slot, x.slots, raw.slice(i + slot.length + 2)); if (v === null) whole = false; return v ?? ''; });
    return whole ? tidy(out) : null;
  }
  const told = (x: Note | null, more: Partial<Told> = {}): Told | null => { const t = x && text(x); return t ? { at: x.at, text: t, who: x.who, from: null, heard: x.at, ...more } : null; };
  /** What the leader has not learned is left out until the reign is over, and then it stands there as late. What was told otherwise than it was is corrected only then. `done`: they did it, so nobody has to read that they said yes. */
  function came(x: Came | null, done = false): Told[] {
    if (!x || ((x.heard === null || x.why === 'silent') && !over)) return [];
    const from = x.from && x.from !== x.who ? x.from : null, base = { from, heard: x.heard, ...((x.heard === null || x.why === 'silent') && { late: true as const }), ...(x.last && { until: x.last }) };
    const he = { he: value('byHe', { by: x.who ?? '' }, ''), him: value('byHim', { by: x.who ?? '' }, '') }, why = x.why && x.who ? [(e.how === 'left' ? line(`why.${x.reason}.left`, he) : null) ?? line(`why.${x.reason}`, he), x.why === 'silent' ? line('why.unsaid', he) : null] : [];
    const as = x.told && x.heard !== null ? { ...x, ...x.told } : x, many = x.times && words.has(`${as.key}.many`) ? { key: `${as.key}.many`, slots: { ...as.slots, times: `#${x.times}`, first: `@${x.at}`, last: `@${x.last ?? x.at}` } } : {};
    const often = x.times && !('key' in many) ? line(x.times === 2 ? 'times.two' : 'times', { n: count(x.times), last: day(x.last ?? x.at) }) : null, tail = [often, ...why].flatMap((t) => (t ? [upper(t)] : []));
    const main = done && as.key === 'book.came.answered.yes' ? null : told({ ...as, ...many }, base), truth = over && x.told && x.heard !== null ? told(x, { ...base, late: true }) : null;
    return [...(main ? [{ ...main, text: [main.text, ...tail].join(' ') }] : []), ...(truth ? [truth] : [])];
  }

  /** What nobody told the leader stands line by line, because each can still be told. Once the reign is over the same is one line. */
  const once = (rows: readonly Came[]): Came[] => rows.reduce<Came[]>((all, x) => {
    const y = over && x.heard === null ? all.find((z) => z.heard === null && twins(z, x)) : undefined;
    if (y) { y.times = (y.times ?? 1) + (x.times ?? 1); y.last = Math.max(y.last ?? y.at, x.last ?? x.at); } else if (x.key) all.push({ ...x });
    return all;
  }, []);
  const a = e.act, asked = e.asked ? told(e.asked) : null, head = [text(e.is), e.is.slots['on'] ? line('heard-later', { day: day(Number(e.is.slots['on'].slice(1))) }) : null].filter(Boolean).join(' ');
  const word = (['promise', 'swear', 'threaten'] as (string | undefined)[]).includes(a.verb);
  /** What was left open stands there only if something came of it: nobody knew what was promised, or the order was not carried out. The most important first, and no more than three. */
  function open(): string | null {
    const bent = e.by && (e.by.heard !== null || over) && e.by.key.startsWith('book.came.order.bent');
    const left = word && !a.give?.length && !a.want?.length ? [line('gap.give')!] : !bent ? [] : (['about', 'at', 'means', 'by', 'why'] as Gap[]).filter((g) => a.say?.left?.includes(g) && !(g === 'at' && (a.about ?? a.say?.about)?.startsWith('l:'))).flatMap((g) => line(`gap.${g}`) ?? []).slice(0, 3);
    return left.length > 0 ? line('open', { gaps: left.length < 2 ? left[0]! : `${left.slice(0, -1).join(', ')} or ${left.at(-1)}` }) : null;
  }
  const knew = e.knew.flatMap((x) => came(x)), opened = open(), by = came(e.by), lines = once(e.came).map((x) => ({ x, all: came(x, by.length > 0) })).filter((r) => r.all.length > 0).sort((p, q) => p.x.at - q.x.at);
  // The first heavy thing that others did says what it came of. Below a list of news nobody sees the cause.
  const heavy = lines.find(({ x }) => !x.why && HEAVY.test(x.key) && x.key !== e.is.key && x.who !== you && !(a.to ?? []).includes(x.who!))?.all[0];
  if (heavy && head && e.how !== 'came') heavy.text = tidy(line('because', { deed: small(text(e.is)!.split(/\.(?: |$)/)[0]!), text: small(heavy.text) })!);
  const rows = lines.flatMap((r) => r.all);
  const fate = e.came.find((x) => (x.heard !== null || over) && /^book\.came\.vow\.(?:kept|broken|released)/.test(x.key));
  const seen = [...[e.by, ...e.came].filter((x): x is Came => !!x && (x.heard !== null || over)), ...(e.asked ? [e.asked] : [])].flatMap((x) => [x.who, ...Object.values(x.slots)]).concat(Object.values(e.is.slots)).flatMap((x) => x?.split(/[ +]/).map((r) => r.split('/')[0]!) ?? []);
  return {
    n: e.n, at: e.at, where: e.where, how: e.how, sorts: sortsOf(e), text: head ?? '', words: a.words ?? null, open: opened && tidy(opened), asked, knew, by: by[0] ?? null, came: [...by.slice(1), ...rows],
    about: uniq([...(a.to ?? []), a.about, a.say?.about, e.where, ...[...(a.give ?? []), ...(a.want ?? [])].flatMap((g) => [g.who, g.what]), ...seen].filter((x): x is Ref => !!x && /^[plwbnj]:/.test(x) && x !== you)),
    vow: word && (fate || a.give?.length) ? { state: (fate?.key.split('.')[3] ?? 'open') as Vow['state'], due: a.say?.by ?? null } : null,
  };
}
